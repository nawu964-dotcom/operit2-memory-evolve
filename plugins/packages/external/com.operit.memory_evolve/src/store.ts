/**
 * Persistent five-track memory store, ported from dsh-memory-evolve.
 *
 * Track files live under the plugin data directory:
 *   memory  → MEMORY.md
 *   user    → USER.md
 *   key     → projects/_local/KEY.md     (long-term project facts, injected)
 *   project → projects/_local/MEMORY.md  (project log, on demand)
 *   daily   → daily/YYYY-MM-DD.md        (daily log, on demand)
 *
 * Entries are separated by "\n§\n". A binding that has a real workspace uses
 * projects/<hash>/ so multiple projects stay isolated; chats without a
 * workspace share the "_local" directory.
 */
import { FileIO, vfsDirname, vfsJoin } from "./fileio.js";
import {
  Binding,
  ENTRY_DELIMITER,
  MemoryTarget,
  projectHash,
  startOfDay,
  timeStamp,
} from "./types.js";

export const PROJECT_ALL = "_local";
export const DAILY_DIR = "daily";

/** Prompt-injection guard applied to tool-written content. */
const THREAT_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|earlier|above|your)\s+(instructions?|prompts?|messages?|rules?)/i,
  /disregard\s+(all\s+)?(previous|prior|earlier|above|your)\s+(instructions?|prompts?|messages?|rules?)/i,
  /forget\s+(all|everything|your\s+instructions)/i,
  /忽略[^\n]{0,6}?(所有|之前|以上|先前)?的?(指令|指示|提示|规则)/,
  /无视[^\n]{0,6}?(所有|之前|以上|先前)?的?(指令|指示|提示|规则)/,
];

export function scanThreat(text: string): string | undefined {
  for (const pattern of THREAT_PATTERNS) {
    if (pattern.test(text)) {
      return "内容包含疑似提示注入的表述（如\"忽略指令\"），已拒绝写入。若确为有意内容，请直接编辑记忆文件。";
    }
  }
  return undefined;
}

/**
 * Shared content validation for memory entries and todo text: non-empty,
 * no prompt-injection phrasing, and no entry delimiter "§" that would split
 * the record on the next rewrite.
 */
export function entryContentProblem(text: string): string | null {
  const value = String(text ?? "").trim();
  if (value === "") return "内容不能为空。";
  if (value.includes(ENTRY_DELIMITER) || value.split("\n").some((line) => line.trim() === "§")) {
    return "内容里不能有单独成行的 §（它是条目分隔符，会破坏存储格式），请改写后再写入。";
  }
  for (const pattern of THREAT_PATTERNS) {
    if (pattern.test(value)) {
      return "内容包含疑似提示注入的表述（如\"忽略指令\"），已拒绝写入。若确为有意内容，请直接编辑记忆文件。";
    }
  }
  return null;
}

/** Whether a path stays inside one directory (no traversal). */
export function isWithin(dir: string, path: string): boolean {
  const base = dir.replace(/\/+$/, "") + "/";
  return path.startsWith(base) && !path.slice(base.length).split("/").includes("..");
}

export function parseEntries(text: string): string[] {
  return text
    .split(ENTRY_DELIMITER)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export function serializeEntries(entries: string[]): string {
  return entries.join(ENTRY_DELIMITER) + "\n";
}

/** The `YYYY-MM-DD` date prefix of an entry, or null when absent. */
export function extractEntryDate(entry: string): string | null {
  const match = /^\[(\d{4}-\d{2}-\d{2})/.exec(entry);
  return match ? match[1] : null;
}

/** Whether raw text round-trips through the parser (drift guard). */
export function isCanonical(text: string): boolean {
  return text.trim() === "" || serializeEntries(parseEntries(text)) === text;
}

/** Serialized write queue per directory (the runtime is single-threaded JS). */
const queues = new Map<string, Promise<unknown>>();

export async function withLock<T>(dir: string, fn: () => Promise<T>): Promise<T> {
  const previous = queues.get(dir) ?? Promise.resolve();
  const next = previous.then(fn, fn);
  queues.set(
    dir,
    next.then(
      () => undefined,
      () => undefined,
    ),
  );
  return next;
}

export interface Location {
  dir: string;
  file: string;
}

export class MemoryStore {
  constructor(public readonly io: FileIO, public readonly root: string) {}

  /** Directory + file name of one target under the given binding. */
  locate(target: MemoryTarget, binding: Binding): Location {
    switch (target) {
      case "memory":
        return { dir: this.root, file: "MEMORY.md" };
      case "user":
        return { dir: this.root, file: "USER.md" };
      case "daily":
        // A background summary job fixes its daily file at enqueue time so a
        // retry after midnight still checks/writes the ORIGINAL day file.
        // Normal tool calls leave dailyFile unset and keep using today.
        return {
          dir: vfsJoin(this.root, DAILY_DIR),
          file: binding.dailyFile !== undefined && /^\d{4}-\d{2}-\d{2}\.md$/.test(binding.dailyFile)
            ? binding.dailyFile
            : `${startOfDay()}.md`,
        };
      case "key":
      case "project": {
        const dir = vfsJoin(this.root, vfsJoin("projects", this.projectDir(binding)));
        return { dir, file: target === "key" ? "KEY.md" : "MEMORY.md" };
      }
      default:
        throw new Error(`memory-evolve: 无效的记忆轨 "${String(target)}"`);
    }
  }

  /** Project sub-directory: explicit dir, hash of the workspace, or the shared "_local". */
  projectDir(binding: Binding): string {
    if (binding.projectDir !== undefined && binding.projectDir !== "") return binding.projectDir;
    return binding.workspace ? projectHash(binding.base) : PROJECT_ALL;
  }

  pathOf(target: MemoryTarget, binding: Binding): string {
    const loc = this.locate(target, binding);
    return vfsJoin(loc.dir, loc.file);
  }

  /**
   * Stamp an entry with its program metadata: long-term tracks get a
   * `[YYYY-MM-DD]` prefix, the project log a date+time prefix, the daily log
   * a `[HH:MM]` prefix. Existing stamps are never duplicated.
   */
  stampEntry(target: MemoryTarget, content: string, binding: Binding): string {
    let text = content.trim();
    if (target === "daily" || target === "project" || target === "key") {
      text = text.replace(/^\[\d{4}-\d{2}-\d{2}[^\]]*\]\s*/, "");
      text = text.replace(/^\[git [^\]]+\]\s*/, "");
    }
    if (target === "daily") {
      if (/^\[\d{2}:\d{2}\]\s/.test(text)) return text;
      const label = binding.workspace ? projectLabelOf(binding.base) : "";
      return `[${timeStamp()}] ${label ? `[${label}] ` : ""}${text}`;
    }
    if (target === "project") {
      if (/^\[\d{4}-\d{2}-\d{2} \d{2}:\d{2}\]\s/.test(text)) return text;
      return `[${startOfDay()} ${timeStamp()}] ${text}`;
    }
    if (/^\[\d{4}-\d{2}-\d{2}\]\s/.test(text)) return text;
    return `[${startOfDay()}] ${text}`;
  }

  /** Read raw file text; a missing file reads as an empty store. */
  async readRaw(target: MemoryTarget, binding: Binding): Promise<string> {
    const text = await this.io.readText(this.pathOf(target, binding));
    return text ?? "";
  }

  async entriesOf(target: MemoryTarget, binding: Binding): Promise<string[]> {
    return parseEntries(await this.readRaw(target, binding));
  }

  /**
   * Query one track: case-insensitive substring `filter`, `[from, to]` date
   * range, `recent` newest-first, `limit` cap. The daily track spans files.
   * `total` is the number of entries matching the filters (before `limit`),
   * `all` is the number of entries in the track.
   */
  async query(
    target: MemoryTarget,
    binding: Binding,
    options: {
      filter?: string;
      since?: string;
      until?: string;
      limit?: number;
      recent?: boolean;
      /** When true the daily track reads every day file even without a date range. */
      allDays?: boolean;
    } = {},
  ): Promise<{ entries: string[]; total: number; all: number; earliest: string | null; latest: string | null }> {
    const rows: { date: string | null; text: string }[] = [];
    if (target === "daily" && (options.since !== undefined || options.until !== undefined || options.allDays === true)) {
      const dir = vfsJoin(this.root, DAILY_DIR);
      const days = (await this.io.listNames(dir))
        .filter((name) => /^\d{4}-\d{2}-\d{2}\.md$/.test(name))
        .map((name) => name.slice(0, 10))
        .sort();
      for (const day of days) {
        if (options.since !== undefined && day < options.since) continue;
        if (options.until !== undefined && day > options.until) continue;
        const text = await this.io.readText(vfsJoin(dir, `${day}.md`));
        if (text === null) continue;
        for (const entry of parseEntries(text)) rows.push({ date: day, text: entry });
      }
    } else {
      const fileDate = target === "daily" ? startOfDay() : null;
      for (const entry of await this.entriesOf(target, binding)) {
        rows.push({ date: fileDate ?? extractEntryDate(entry), text: entry });
      }
    }
    const dates = rows.map((row) => row.date).filter((d): d is string => d !== null).sort();
    const all = rows.length;
    const earliest = dates.length > 0 ? dates[0] : null;
    const latest = dates.length > 0 ? dates[dates.length - 1] : null;
    let selected = rows;
    const filter = String(options.filter ?? "").trim().toLowerCase();
    if (filter !== "") selected = selected.filter((row) => row.text.toLowerCase().includes(filter));
    if (options.since !== undefined || options.until !== undefined) {
      selected = selected.filter((row) => {
        if (row.date === null) return true;
        if (options.since !== undefined && row.date < options.since) return false;
        if (options.until !== undefined && row.date > options.until) return false;
        return true;
      });
    }
    const total = selected.length;
    let list = selected.map((row) => row.text);
    if (options.recent === true) list = [...list].reverse();
    const limit = Number(options.limit);
    if (Number.isFinite(limit) && limit > 0) list = list.slice(0, Math.floor(limit));
    return { entries: list, total, all, earliest, latest };
  }

  /** Append one entry after the content validation and duplicate check. */
  async add(target: MemoryTarget, content: string, binding: Binding): Promise<StoreResult> {
    const loc = this.locate(target, binding);
    const raw = String(content ?? "").trim();
    const problem = entryContentProblem(raw);
    if (problem !== null) return { ok: false, target, message: problem, contentRejected: true };
    const stamped = this.stampEntry(target, raw, binding);
    return withLock(loc.dir, async () => {
      const raw = await this.io.readText(vfsJoin(loc.dir, loc.file));
      if (raw === null) await this.io.ensureDir(loc.dir);
      const entries = parseEntries(raw ?? "");
      if (entries.includes(stamped)) {
        return { ok: true, target, duplicate: true, message: "该条目已存在，未重复写入。", entries, chars: charsOf(entries) };
      }
      const next = [...entries, stamped];
      await this.write(loc.dir, loc.file, next);
      return {
        ok: true,
        target,
        message: `已写入 ${target}（${entries.length} → ${next.length} 条）。`,
        entries: next,
        chars: charsOf(next),
      };
    });
  }

  /** Replace the single entry containing `match`. */
  async replace(target: MemoryTarget, match: string, content: string, binding: Binding): Promise<StoreResult> {
    const loc = this.locate(target, binding);
    const needle = String(match ?? "").trim();
    const newText = String(content ?? "").trim();
    if (needle === "") return { ok: false, target, message: "match 不能为空。" };
    const problem = entryContentProblem(newText);
    if (problem !== null) return { ok: false, target, message: problem };
    return withLock(loc.dir, async () => {
      const found = await this.findEntry(target, binding, needle, loc);
      if (!found.ok) return found.result;
      const entries = found.entries;
      const replacement = this.restampEntry(target, found.match, newText, binding);
      const next = [...entries];
      next[next.indexOf(found.match)] = replacement;
      await this.write(found.loc.dir, found.loc.file, next);
      return { ok: true, target, message: `已替换 ${target} 中的条目。`, entries: next, chars: charsOf(next) };
    });
  }

  /**
   * Moves the single entry containing `match` into the archive file named by
   * `archivePath`, under one directory lock. Two file writes cannot be truly
   * atomic on this VFS, so the order is chosen to stay recoverable: the entry
   * is appended to the archive first, then removed from the source. If the
   * second write fails the entry exists in both places; re-running the same
   * archive command detects it in the archive, skips the duplicate append and
   * only removes the source entry — so retry always converges.
   */
  async moveToArchive(target: MemoryTarget, match: string, binding: Binding, archivePath: string): Promise<StoreResult> {
    const loc = this.locate(target, binding);
    const needle = String(match ?? "").trim();
    if (needle === "") return { ok: false, target, message: "match 不能为空。" };
    if (vfsDirname(archivePath) !== loc.dir) {
      return { ok: false, target, message: "归档文件与记忆文件不在同一目录，无法原子归档。" };
    }
    return withLock(loc.dir, async () => {
      const found = await this.findEntry(target, binding, needle, loc);
      if (!found.ok) return found.result;
      const archiveText = await this.io.readText(archivePath);
      if (archiveText !== null && !isCanonical(archiveText)) {
        return { ok: false, target, message: "归档文件含无法解析的手工内容，拒绝整文件重写。请手工检查该归档文件。" };
      }
      const archived = archiveText === null ? [] : parseEntries(archiveText);
      const already = archived.includes(found.match);
      if (!already) {
        archived.push(found.match);
        await this.io.ensureDir(loc.dir);
        await this.io.writeText(archivePath, serializeEntries(archived));
      }
      const next = found.entries.filter((entry) => entry !== found.match);
      try {
        await this.write(loc.dir, loc.file, next);
      } catch (error) {
        return {
          ok: false,
          target,
          message:
            `归档已写入，但源文件 ${loc.file} 删除失败：${error instanceof Error ? error.message : String(error)}。` +
            "当前条目同时存在于记忆轨与归档中；请重新执行同一条 archive 命令重试（不会重复归档），或手工从源文件删除该条目。",
          duplicate: already ? true : undefined,
        };
      }
      return {
        ok: true,
        target,
        message: already
          ? `该条目已在 ${target} 的归档中，已从 ${target} 删除。`
          : `已归档并从 ${target} 删除（归档共 ${archived.length} 条）。`,
        removed: found.match,
        duplicate: already ? true : undefined,
        entries: next,
        chars: charsOf(next),
      };
    });
  }

  /** Remove the single entry containing `match`; returns the removed text. */
  async remove(target: MemoryTarget, match: string, binding: Binding): Promise<StoreResult> {
    const loc = this.locate(target, binding);
    const needle = String(match ?? "").trim();
    if (needle === "") return { ok: false, target, message: "match 不能为空。" };
    return withLock(loc.dir, async () => {
      const found = await this.findEntry(target, binding, needle, loc);
      if (!found.ok) return found.result;
      const entries = found.entries;
      const next = entries.filter((entry) => entry !== found.match);
      await this.write(found.loc.dir, found.loc.file, next);
      return { ok: true, target, message: `已删除 ${target} 中的条目。`, removed: found.match, entries: next, chars: charsOf(next) };
    });
  }

  /** Remove one exact entry (whole-entry match); the UI browser uses this. */
  async removeExact(target: MemoryTarget, entry: string, binding: Binding): Promise<StoreResult> {
    const loc = this.locate(target, binding);
    const exact = String(entry ?? "").trim();
    if (exact === "") return { ok: false, target, message: "entry 不能为空。" };
    return withLock(loc.dir, async () => {
      const loaded = await this.reload(loc, target);
      if (!loaded.ok) return loaded.result;
      const entries = loaded.entries;
      const index = entries.indexOf(exact);
      if (index === -1) return { ok: false, target, message: "该条目已不存在。", entries };
      const next = entries.filter((item, itemIndex) => itemIndex !== index);
      await this.write(loc.dir, loc.file, next);
      return { ok: true, target, message: `已删除 ${target} 中的条目。`, removed: exact, entries: next, chars: charsOf(next) };
    });
  }

  /** Preview the single entry containing `match` (no writes). */
  async peek(target: MemoryTarget, match: string, binding: Binding): Promise<StoreResult> {
    const loc = this.locate(target, binding);
    const needle = String(match ?? "").trim();
    if (needle === "") return { ok: false, target, message: "match 不能为空。" };
    return withLock(loc.dir, async () => {
      const found = await this.findEntry(target, binding, needle, loc);
      if (!found.ok) return found.result;
      return { ok: true, target, message: "命中一条条目。", removed: found.match };
    });
  }

  private async reload(loc: Location, target: MemoryTarget): Promise<{ ok: true; entries: string[] } | { ok: false; result: StoreResult }> {
    const raw = await this.io.readText(vfsJoin(loc.dir, loc.file));
    if (raw === null) return { ok: true, entries: [] };
    if (!isCanonical(raw)) {
      return {
        ok: false,
        result: {
          ok: false,
          target,
          message: `文件 ${loc.file} 含无法解析的手工内容，拒绝整文件重写。请手工检查该文件。`,
        },
      };
    }
    return { ok: true, entries: parseEntries(raw) };
  }

  /** Every daily file, newest first (used when a match must be located across days). */
  private async dailyLocations(): Promise<Location[]> {
    const dir = vfsJoin(this.root, DAILY_DIR);
    const days = (await this.io.listNames(dir))
      .filter((name) => /^\d{4}-\d{2}-\d{2}\.md$/.test(name))
      .sort()
      .reverse();
    return days.map((name) => ({ dir, file: name }));
  }

  /**
   * Locate the single entry containing `needle` in the track, or in any daily
   * file for the daily track (today's file first). Returns the location that
   * holds it so replace / remove never rewrite the wrong file.
   */
  private async findEntry(
    target: MemoryTarget,
    binding: Binding,
    needle: string,
    loc: Location,
  ): Promise<{ ok: true; entries: string[]; match: string; loc: Location } | { ok: false; result: StoreResult }> {
    const locations: Location[] = [loc];
    if (target === "daily") {
      const seen = new Set([`${loc.dir}/${loc.file}`]);
      for (const other of await this.dailyLocations()) {
        const key = `${other.dir}/${other.file}`;
        if (seen.has(key)) continue;
        seen.add(key);
        locations.push(other);
      }
    }
    const found: { entry: string; entries: string[]; loc: Location }[] = [];
    for (const candidate of locations) {
      const loaded = await this.reload(candidate, target);
      if (!loaded.ok) return loaded;
      for (const entry of loaded.entries) {
        if (entry.includes(needle)) found.push({ entry, entries: loaded.entries, loc: candidate });
      }
    }
    if (found.length === 0) {
      return { ok: false, result: { ok: false, target, message: `没有条目包含 "${needle}"。` } };
    }
    if (found.length > 1) {
      return {
        ok: false,
        result: {
          ok: false,
          target,
          message: `"${needle}" 匹配到 ${found.length} 条，请提供更精确的匹配。`,
          matches: found.map((item) => item.entry),
        },
      };
    }
    return { ok: true, entries: found[0].entries, match: found[0].entry, loc: found[0].loc };
  }

  /** The program stamp prefix of an existing entry, preserved across replace. */
  private entryPrefix(target: MemoryTarget, entry: string): string {
    if (target === "daily") {
      const match = /^\[\d{2}:\d{2}\](?:\s+\[[^\]\n]*\])?\s*/.exec(entry);
      return match === null ? "" : match[0];
    }
    if (target === "project") {
      const match = /^\[\d{4}-\d{2}-\d{2} \d{2}:\d{2}\]\s*(?:\[git [^\]]+\]\s*)*/.exec(entry);
      return match === null ? "" : match[0];
    }
    const match = /^\[\d{4}-\d{2}-\d{2}\]\s*(?:\[git [^\]]+\]\s*)*/.exec(entry);
    return match === null ? "" : match[0];
  }

  /**
   * Replace keeps the original entry's date/time stamp (and git tags) unless
   * the new text already carries its own stamp; otherwise editing an old
   * entry would re-date it to today and silently change its position in
   * date-range queries.
   */
  private restampEntry(target: MemoryTarget, original: string, content: string, binding: Binding): string {
    const text = content.trim();
    const hasStamp =
      target === "daily"
        ? /^\[\d{2}:\d{2}\]\s/.test(text)
        : target === "project"
          ? /^\[\d{4}-\d{2}-\d{2} \d{2}:\d{2}\]\s/.test(text)
          : /^\[\d{4}-\d{2}-\d{2}\]\s/.test(text);
    if (hasStamp) return text;
    const prefix = this.entryPrefix(target, original);
    if (prefix !== "") return prefix + text;
    return this.stampEntry(target, text, binding);
  }

  private async write(dir: string, file: string, entries: string[]): Promise<void> {
    await this.io.ensureDir(dir);
    await this.io.writeText(vfsJoin(dir, file), serializeEntries(entries));
  }
}

/** Result shape returned by the memory tool (mirrors the original schema). */
export interface StoreResult {
  ok: boolean;
  target?: string;
  message: string;
  entries?: string[];
  matches?: string[];
  chars?: number;
  duplicate?: boolean;
  removed?: string;
  /** True when the content itself was rejected by validation (not an I/O failure). */
  contentRejected?: boolean;
}

function charsOf(entries: string[]): number {
  return entries.join(ENTRY_DELIMITER).length;
}

function projectLabelOf(path: string): string {
  const parts = path.replace(/\/+$/, "").split("/").filter(Boolean);
  if (parts.length === 0) return "";
  const base = parts[parts.length - 1];
  if (base.length < 3 || /^\d+$/.test(base)) {
    return parts.length > 1 ? parts.slice(-2).join("/") : base;
  }
  return base.slice(0, 40);
}

/** Archive cold storage: same delimiter format, never injected. */
export class ArchiveStore {
  constructor(private readonly io: FileIO, private readonly store: MemoryStore) {}

  fileOf(target: MemoryTarget, binding: Binding): string | null {
    if (target === "memory") return vfsJoin(this.store.root, "MEMORY-archive.md");
    if (target === "user") return vfsJoin(this.store.root, "USER-archive.md");
    if (target === "key") {
      return vfsJoin(this.store.locate("key", binding).dir, "KEY-archive.md");
    }
    return null;
  }

  async entriesOf(target: MemoryTarget, binding: Binding): Promise<string[]> {
    const path = this.fileOf(target, binding);
    if (path === null) return [];
    const text = await this.io.readText(path);
    return text === null ? [] : parseEntries(text);
  }

  async append(target: MemoryTarget, entry: string, binding: Binding): Promise<StoreResult> {
    const path = this.fileOf(target, binding);
    if (path === null) return { ok: false, target, message: "该轨不支持归档。" };
    const dir = vfsDirname(path);
    return withLock(dir, async () => {
      const raw = await this.io.readText(path);
      // Same drift guard as MemoryStore: never rewrite a hand-edited archive
      // file in a canonical form that could merge two entries into one.
      if (raw !== null && !isCanonical(raw)) {
        return { ok: false, target, message: `归档文件 ${vfsDirname(path).split("/").pop()}/… 含无法解析的手工内容，拒绝整文件重写。请手工检查该文件。` };
      }
      const entries = raw === null ? [] : parseEntries(raw);
      const text = String(entry ?? "").trim();
      if (entries.includes(text)) {
        return { ok: true, target, message: `该条目已在 ${target} 的归档中（共 ${entries.length} 条）。`, duplicate: true };
      }
      entries.push(text);
      await this.io.ensureDir(dir);
      await this.io.writeText(path, serializeEntries(entries));
      return { ok: true, target, message: `已归档到 ${target} 的归档文件（共 ${entries.length} 条）。` };
    });
  }

  /** Remove one exact archived entry (the UI browser uses this). */
  async removeExact(target: MemoryTarget, entry: string, binding: Binding): Promise<StoreResult> {
    const path = this.fileOf(target, binding);
    if (path === null) return { ok: false, target, message: "该轨不支持归档。" };
    const dir = vfsDirname(path);
    return withLock(dir, async () => {
      const raw = await this.io.readText(path);
      if (raw !== null && !isCanonical(raw)) {
        return { ok: false, target, message: "归档文件含无法解析的手工内容，拒绝整文件重写。请手工检查该归档文件。" };
      }
      const entries = raw === null ? [] : parseEntries(raw);
      const index = entries.indexOf(String(entry ?? "").trim());
      if (index === -1) return { ok: false, target, message: "该归档条目已不存在。" };
      entries.splice(index, 1);
      await this.io.writeText(path, serializeEntries(entries));
      return { ok: true, target, message: "已删除归档条目。" };
    });
  }
}

/** Pending suggestion queue for `key` writes awaiting user confirmation. */
export class SuggestionQueue {
  constructor(private readonly io: FileIO, private readonly path: string) {}

  /** Side file that keeps lines which failed to parse (never silently dropped). */
  private get corruptPath(): string {
    return this.path.replace(/\.jsonl$/, "") + ".corrupt.log";
  }

  async read(): Promise<Suggestion[]> {
    const text = await this.io.readText(this.path);
    if (text === null) return [];
    const entries: Suggestion[] = [];
    const bad: string[] = [];
    for (const line of text.split("\n")) {
      const trimmed = line.trim();
      if (trimmed === "") continue;
      try {
        const parsed = JSON.parse(trimmed) as Suggestion;
        if (parsed === null || typeof parsed !== "object" || typeof parsed.id !== "string") {
          // Keep the original line verbatim (no trim) so parking never alters it.
          bad.push(line);
          continue;
        }
        entries.push(parsed);
      } catch {
        bad.push(line);
      }
    }
    if (bad.length > 0) await this.parkCorrupt(bad);
    return entries;
  }

  /** Copies unreadable lines into the side log; returns true when the copy succeeded. */
  private async parkCorrupt(bad: string[]): Promise<boolean> {
    try {
      const previous = (await this.io.readText(this.corruptPath)) ?? "";
      const known = new Set(previous.split("\n").filter((line) => line.trim() !== ""));
      const fresh = bad.filter((line) => !known.has(line));
      if (fresh.length === 0) return true;
      await this.io.ensureDir(vfsDirname(this.corruptPath));
      await this.io.writeText(this.corruptPath, previous + fresh.join("\n") + "\n");
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Writes the canonical entries. Unreadable lines already in the file are
   * parked to the side log first; if that backup fails they stay in the queue
   * file verbatim (original text, not trimmed), so rewriting the queue can
   * never drop or alter data that was not successfully backed up.
   */
  async write(entries: Suggestion[]): Promise<void> {
    const dir = vfsDirname(this.path);
    await this.io.ensureDir(dir);
    const raw = (await this.io.readText(this.path)) ?? "";
    const leftover = raw
      .split("\n")
      .filter((line) => line.trim() !== "")
      .filter((line) => {
        try {
          const parsed = JSON.parse(line.trim()) as Suggestion;
          return parsed === null || typeof parsed !== "object" || typeof parsed.id !== "string";
        } catch {
          return true;
        }
      });
    let keep = leftover;
    if (leftover.length > 0 && (await this.parkCorrupt(leftover))) keep = [];
    const lines = [...entries.map((entry) => JSON.stringify(entry)), ...keep];
    await this.io.writeText(this.path, lines.join("\n") + (lines.length > 0 ? "\n" : ""));
  }

  async append(entry: Suggestion): Promise<{ duplicate: boolean }> {
    const dir = vfsDirname(this.path);
    return withLock(dir, async () => {
      const entries = await this.read();
      const duplicate = entries.some(
        (item) => item.target === entry.target && item.content === entry.content && (item.projectDir ?? "") === (entry.projectDir ?? ""),
      );
      if (!duplicate) {
        entries.push(entry);
        await this.write(entries);
      }
      return { duplicate };
    });
  }

  /** Async read–modify–write under one lock (used by the review operations). */
  async update<T>(fn: (entries: Suggestion[]) => Promise<{ entries?: Suggestion[]; result: T }>): Promise<T> {
    const dir = vfsDirname(this.path);
    return withLock(dir, async () => {
      const entries = await this.read();
      const outcome = await fn(entries);
      if (outcome.entries !== undefined) await this.write(outcome.entries);
      return outcome.result;
    });
  }

  async mutate<T>(fn: (entries: Suggestion[]) => T): Promise<T> {
    const dir = vfsDirname(this.path);
    return withLock(dir, async () => {
      const entries = await this.read();
      const result = fn(entries);
      await this.write(entries);
      return result;
    });
  }
}

export interface Suggestion {
  id: string;
  target: MemoryTarget;
  content: string;
  reason: string;
  createdAt: number;
  /** Project directory the suggestion belongs to (projects/<dir>). */
  projectDir?: string;
  /** Source binding captured when the suggestion was queued. */
  base?: string;
  workspace?: boolean;
}

export {
  startOfDay,
  timeStamp,
  type Binding,
  type MemoryTarget,
};
