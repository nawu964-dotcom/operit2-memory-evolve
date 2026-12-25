/**
 * Four-track todo store, ported from dsh-memory-evolve (life / work / project / daily).
 * Same §-delimited entry format with a machine-readable tag line:
 *   [2026-08-06 21:30] [id: a1b2c3d4] [q1] [due: 2026-08-10] [status: doing] [cat: 生活]
 *   待办正文
 */
import { FileIO, vfsDirname, vfsJoin } from "./fileio.js";
import { MemoryStore, scanThreat, withLock } from "./store.js";
import { Binding, ENTRY_DELIMITER, startOfDay, timeStamp } from "./types.js";

export type TodoTarget = "life" | "work" | "project" | "daily";
export const TODO_TARGETS: TodoTarget[] = ["life", "work", "project", "daily"];
export const DEFAULT_VIEW_LIMIT = 8;

export const TODO_HEADER = `<!--
待办条目格式说明（程序自动维护，请勿手改结构）：
- 条目以 § 分隔；第一条 § 之前的本注释块是格式说明，不是待办
- 每条待办的首行是元数据 tag（顺序固定，可缺省的部分省略）：
  [创建时间] 程序自动盖戳（如 [2026-08-06 21:30]）
  [id: 8位十六进制] 条目的唯一标识，dtodo 工具按它操作
  [q1] 重要且紧急  [q2] 重要不紧急  [q3] 紧急不重要  [q4] 不重要不紧急（缺省=未分类）
  [due: YYYY-MM-DD] 截止日期（缺省=不限）
  [status: pending|doing|done|blocked|cancelled] 状态（缺省 pending）
  [done: YYYY-MM-DD HH:MM] 完成时间（程序盖戳，仅 done 状态）
  [cat: 分类] 可选
- 首行 tag 之后是待办内容，可多行
-->
`;

const TIME_RE = /^\[(\d{4}-\d{2}-\d{2}(?:\s\d{2}:\d{2})?)\]\s*/;
const ID_RE = /\[id:\s*([0-9a-f]{8})\]/i;
const QUAD_RE = /\[q([1-4])\]/i;
const DUE_RE = /\[due:\s*(\d{4}-\d{2}-\d{2})\]/i;
const STATUS_RE = /\[status:\s*(pending|doing|done|blocked|cancelled)\]/i;
const DONE_RE = /\[done:\s*(\d{4}-\d{2}-\d{2}(?:\s\d{2}:\d{2})?)\]/i;
const CAT_RE = /\[cat:\s*([^\]]+)\]/i;

export interface TodoItem {
  id: string | null;
  time: string;
  quadrant: string | null;
  due: string | null;
  status: string;
  doneAt: string | null;
  cat: string | null;
  text: string;
  raw: string;
  /** Hand-written block without a `[YYYY-MM-DD HH:MM]` header: kept verbatim on rewrite. */
  unparsed?: boolean;
  /** Only set for items read from the daily track. */
  day?: string;
  /** Set on items from past daily files. */
  past?: boolean;
  /** Filled in by the list view. */
  target?: TodoTarget;
}

export interface TodoMeta {
  quadrant: string | null;
  due: string | null;
  status: string;
  cat: string | null;
  doneAt: string | null;
  id: string | null;
  time: string;
}

function nowStamp(): string {
  return `${startOfDay()} ${timeStamp()}`;
}

/** 8-hex random id from Math.random (no crypto module in this runtime). */
function newId(): string {
  let id = "";
  while (id.length < 8) id += Math.floor(Math.random() * 16).toString(16);
  return id;
}

export function parseTodoEntry(raw: string): TodoItem | null {
  const first = raw.split("\n", 1)[0];
  const time = TIME_RE.exec(first);
  if (time === null) return null;
  return {
    id: ID_RE.exec(first)?.[1] ?? null,
    time: time[1],
    quadrant: QUAD_RE.exec(first) ? `q${QUAD_RE.exec(first)![1]}` : null,
    due: DUE_RE.exec(first)?.[1] ?? null,
    status: STATUS_RE.exec(first)?.[1] ?? "pending",
    doneAt: DONE_RE.exec(first)?.[1] ?? null,
    cat: CAT_RE.exec(first)?.[1]?.trim() || null,
    text: raw.slice(first.length).trim(),
    raw,
  };
}

/** A hand-written block without the metadata header: preserved verbatim, never listed or edited by id. */
function unparsedItem(raw: string): TodoItem {
  return {
    id: null,
    time: "",
    quadrant: null,
    due: null,
    status: "pending",
    doneAt: null,
    cat: null,
    text: raw,
    raw,
    unparsed: true,
  };
}

/** Same validation for add and update: non-empty, no injection phrasing, no format-breaking delimiter. */
export function todoTextProblem(text: string): string | null {
  const value = String(text ?? "").trim();
  if (value === "") return "待办内容不能为空。";
  if (value.split("\n").some((line) => line.trim() === "§") || value.includes(ENTRY_DELIMITER)) {
    return "待办正文不能单独成行的 §（它是条目分隔符，会破坏存储格式），请改写后再写入。";
  }
  const threat = scanThreat(value);
  return threat ?? null;
}

export const TODO_STATUSES = ["pending", "doing", "done", "blocked", "cancelled"] as const;

/**
 * Metadata validation for add / update: every field ends up inside the tag
 * line, so an unvalidated value could inject extra "[...]" tags and change
 * the item's status or quadrant (e.g. due="2026-12-30] [status: done").
 */
export function todoMetaProblem(meta: {
  quadrant?: string | null;
  due?: string | null;
  cat?: string | null;
  status?: string | null;
}): string | null {
  if (meta.quadrant !== undefined && meta.quadrant !== null && !/^q[1-4]$/.test(String(meta.quadrant))) {
    return `无效的四象限 "${meta.quadrant}"，应为 q1 / q2 / q3 / q4。`;
  }
  if (meta.due !== undefined && meta.due !== null && !isValidTodoDate(String(meta.due))) {
    return `无效的截止日期 "${meta.due}"，应为 YYYY-MM-DD。`;
  }
  if (meta.status !== undefined && meta.status !== null && !(TODO_STATUSES as readonly string[]).includes(String(meta.status))) {
    return `无效的状态 "${meta.status}"，应为 ${TODO_STATUSES.join(" / ")}。`;
  }
  if (meta.cat !== undefined && meta.cat !== null) {
    if (/[\]\[\r\n]/.test(String(meta.cat))) {
      return "分类标签里不能有方括号或换行（会破坏待办 tag 行）。";
    }
    if (String(meta.cat).trim().length > 40) return "分类标签过长（最多 40 字）。";
  }
  return null;
}

/** Daily files live in daily/ and are addressed by a YYYY-MM-DD date. */
export function isValidTodoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

export function stampTodoLine(meta: TodoMeta, content: string): string {
  const parts = [`[${meta.time}]`, `[id: ${meta.id}]`];
  if (meta.quadrant) parts.push(`[${meta.quadrant}]`);
  if (meta.due) parts.push(`[due: ${meta.due}]`);
  parts.push(`[status: ${meta.status ?? "pending"}]`);
  if (meta.cat) parts.push(`[cat: ${meta.cat}]`);
  if (meta.doneAt) parts.push(`[done: ${meta.doneAt}]`);
  return `${parts.join(" ")}\n${content.trim()}`;
}

export class TodoStore {
  constructor(
    private readonly io: FileIO,
    private readonly root: string,
    private readonly memory: MemoryStore,
  ) {}

  fileOf(target: TodoTarget, binding: Binding, date?: string): string {
    switch (target) {
      case "life":
        return vfsJoin(this.root, "TODOS-life.md");
      case "work":
        return vfsJoin(this.root, "TODOS-work.md");
      case "daily": {
        const day = date ?? startOfDay();
        if (!isValidTodoDate(day)) throw new Error(`无效的日期 "${day}"，应为 YYYY-MM-DD。`);
        return vfsJoin(this.root, vfsJoin("daily", `${day}.todo.md`));
      }
      case "project":
        return vfsJoin(this.memory.locate("project", binding).dir, "TODOS.md");
      default:
        throw new Error(`memory-evolve: 无效的待办轨 "${String(target)}"`);
    }
  }

  parseAll(text: string): TodoItem[] {
    const body = text
      .replace(/^<!--[\s\S]*?-->\s*/, "")
      .replace(/^\s*§\s*\n?/, "")
      .trim();
    if (body === "") return [];
    return body
      .split(ENTRY_DELIMITER)
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0)
      .map((entry) => parseTodoEntry(entry) ?? unparsedItem(entry));
  }

  async itemsOf(target: TodoTarget, binding: Binding, date?: string): Promise<TodoItem[]> {
    const text = (await this.io.readText(this.fileOf(target, binding, date))) ?? "";
    const items = this.parseAll(text);
    if (target === "daily") {
      const day = date ?? startOfDay();
      for (const item of items) item.day = day;
    }
    return items;
  }

  private async write(target: TodoTarget, binding: Binding, items: TodoItem[], date?: string): Promise<void> {
    const path = this.fileOf(target, binding, date);
    const body = items.map((item) => item.raw).join(ENTRY_DELIMITER);
    await this.io.ensureDir(vfsDirname(path));
    await this.io.writeText(path, `${TODO_HEADER}${body.length > 0 ? `\n§\n${body}\n` : ""}`);
  }

  /** Reads, mutates and writes one track's file under its directory lock. */
  private async mutate<T>(
    target: TodoTarget,
    binding: Binding,
    date: string | undefined,
    fn: (items: TodoItem[]) => { items?: TodoItem[]; result: T },
  ): Promise<T> {
    const path = this.fileOf(target, binding, date);
    const dir = vfsDirname(path);
    return withLock(dir, async () => {
      const items = await this.itemsOf(target, binding, date);
      const outcome = fn(items);
      if (outcome.items !== undefined) await this.write(target, binding, outcome.items, date);
      return outcome.result;
    });
  }

  async addTodo(
    target: TodoTarget,
    content: string,
    meta: { quadrant?: string | null; due?: string | null; cat?: string | null },
    binding: Binding,
    date?: string,
  ): Promise<{ ok: boolean; message: string; id?: string; target: TodoTarget }> {
    const problem = todoTextProblem(content);
    if (problem !== null) return { ok: false, message: problem, target };
    const metaProblem = todoMetaProblem(meta);
    if (metaProblem !== null) return { ok: false, message: metaProblem, target };
    const text = String(content ?? "").trim();
    const id = newId();
    const item = {
      raw: stampTodoLine(
        {
          time: nowStamp(),
          id,
          quadrant: meta.quadrant ?? null,
          due: meta.due ?? null,
          status: "pending",
          cat: meta.cat ?? null,
          doneAt: null,
        },
        text,
      ),
    } as TodoItem;
    return this.mutate(target, binding, date, (items) => {
      const next = [...items, item];
      return {
        items: next,
        result: { ok: true, message: `已添加到 ${target} 待办（共 ${next.length} 条）。`, id, target },
      };
    });
  }

  async updateTodo(
    target: TodoTarget,
    id: string,
    patch: { status?: string; quadrant?: string | null; due?: string | null; cat?: string | null; content?: string },
    binding: Binding,
    date?: string,
  ): Promise<{ ok: boolean; message: string; target: TodoTarget }> {
    if (patch.content !== undefined) {
      const problem = todoTextProblem(patch.content);
      if (problem !== null) return { ok: false, message: problem, target };
    }
    const metaProblem = todoMetaProblem(patch);
    if (metaProblem !== null) return { ok: false, message: metaProblem, target };
    type Result = { ok: boolean; message: string; target: TodoTarget };
    return this.mutate<Result>(target, binding, date, (items) => {
      const index = items.findIndex((entry) => entry.id === id);
      if (index === -1) {
        return { result: { ok: false, message: `未找到待办 id=${id}（轨 ${target}）。`, target } };
      }
      const current = items[index];
      const nextStatus = patch.status ?? current.status;
      const doneAt = nextStatus === "done" ? (current.doneAt ?? nowStamp()) : null;
      const next = [...items];
      next[index] = {
        ...current,
        raw: stampTodoLine(
          {
            time: current.time,
            id: current.id,
            quadrant: patch.quadrant !== undefined ? patch.quadrant : current.quadrant,
            due: patch.due !== undefined ? patch.due : current.due,
            status: nextStatus,
            cat: patch.cat !== undefined ? patch.cat : current.cat,
            doneAt,
          },
          patch.content !== undefined ? patch.content : current.text,
        ),
      } as TodoItem;
      return { items: next, result: { ok: true, message: `已更新 ${target} 待办 ${id}。`, target } };
    });
  }

  async removeTodo(
    target: TodoTarget,
    id: string,
    binding: Binding,
    date?: string,
  ): Promise<{ ok: boolean; message: string; target: TodoTarget }> {
    type Result = { ok: boolean; message: string; target: TodoTarget };
    return this.mutate<Result>(target, binding, date, (items) => {
      const next = items.filter((entry) => entry.id !== id);
      if (next.length === items.length) {
        return { result: { ok: false, message: `未找到待办 id=${id}（轨 ${target}）。`, target } };
      }
      return { items: next, result: { ok: true, message: `已删除 ${target} 待办 ${id}。`, target } };
    });
  }

  async listTodos(
    targets: TodoTarget[],
    options: {
      status?: string;
      quadrant?: string;
      due?: string;
      cat?: string;
      date?: string;
      all?: boolean;
      past?: boolean;
      expired?: boolean;
    },
    binding: Binding,
  ): Promise<{ items: TodoItem[]; total: number; truncated: boolean; defaultView: boolean; hint: string | null }> {
    const today = startOfDay();
    const done = (item: TodoItem) => item.status === "done" || item.status === "cancelled";
    const isOverdue = (item: TodoItem) => item.due !== null && item.due < today && !done(item);
    const isToday = (item: TodoItem) => item.due === today && !done(item);
    const isPast = (item: TodoItem) => item.past === true;
    const wantStatus = (item: TodoItem) =>
      options.status === undefined || options.status === "all" || item.status === options.status;
    const wantQuadrant = (item: TodoItem) =>
      options.quadrant === undefined || options.quadrant === "all" || item.quadrant === options.quadrant;
    const wantDue = (item: TodoItem) => {
      if (options.due === undefined || options.due === "all") return true;
      if (options.due === "overdue") return isOverdue(item);
      if (options.due === "today") return isToday(item) || isOverdue(item);
      return true;
    };
    const wantCat = (item: TodoItem) =>
      options.cat === undefined ||
      (item.cat !== null && item.cat.toLowerCase().includes(String(options.cat).toLowerCase()));

    const all: TodoItem[] = [];
    const seen = new Set<string | null>();
    for (const target of targets) {
      let items: TodoItem[];
      try {
        items = await this.itemsOf(target, binding, options.date);
      } catch (error) {
        // Surface read failures (host IO / permissions) instead of silently
        // reporting "no todos" — the caller must know the list is incomplete.
        throw new Error(`读取待办 ${target} 失败：${error instanceof Error ? error.message : String(error)}`);
      }
      for (const item of items) {
        if (item.unparsed === true) continue;
        if (!wantStatus(item) || !wantQuadrant(item) || !wantDue(item) || !wantCat(item)) continue;
        // Only dedupe real ids; hand-written entries without an id are all distinct.
        if (item.id !== null) {
          if (seen.has(item.id)) continue;
          seen.add(item.id);
        }
        all.push({ ...item, target });
      }
    }
    if (options.past === true && targets.includes("daily")) {
      for (const item of await this.pastItemsOf(binding, today)) {
        if (item.unparsed === true) continue;
        if (!wantStatus(item) || !wantQuadrant(item) || !wantDue(item) || !wantCat(item)) continue;
        if (item.id !== null) {
          if (seen.has(item.id)) continue;
          seen.add(item.id);
        }
        const expired = !done(item) && (item.due === null || item.due < today);
        if (options.expired !== true && expired) continue;
        all.push({ ...item, past: true, target: "daily" });
      }
    }

    const defaultView =
      options.all !== true && options.past !== true && options.status === undefined && options.quadrant === undefined && options.due === undefined;
    let selected = all;
    if (defaultView) {
      selected = all.filter((item) => {
        if (done(item)) return false;
        if (isOverdue(item) || isToday(item)) return true;
        if (item.target === "project") return true;
        if ((item.target === "life" || item.target === "work") && (item.quadrant === "q1" || item.quadrant === "q2")) return true;
        return item.target === "daily";
      });
    }
    const rank = (item: TodoItem) =>
      isPast(item) ? 9 : isOverdue(item) ? 0 : isToday(item) ? 1 : item.quadrant === "q1" ? 2 : item.quadrant === "q2" ? 3 : item.quadrant === "q3" ? 4 : item.quadrant === "q4" ? 5 : 6;
    selected.sort((a, b) => {
      const diff = rank(a) - rank(b);
      if (diff !== 0) return diff;
      const due = String(a.due ?? "").localeCompare(String(b.due ?? ""));
      if (due !== 0) return due;
      return String(a.time).localeCompare(String(b.time));
    });
    const explicit = options.all === true || options.past === true;
    const truncated = !explicit && selected.length > DEFAULT_VIEW_LIMIT;
    const hint =
      options.past === true && options.expired !== true
        ? "提示：过往每日待办中未完成的过期项默认隐藏，若需查看请加 expired=true 再查一次。"
        : null;
    return {
      items: explicit ? selected : selected.slice(0, DEFAULT_VIEW_LIMIT),
      total: selected.length,
      truncated,
      defaultView,
      hint,
    };
  }

  private async pastItemsOf(binding: Binding, today: string): Promise<TodoItem[]> {
    const dir = vfsJoin(this.root, "daily");
    const days = (await this.io.listNames(dir))
      .filter((name) => /^\d{4}-\d{2}-\d{2}\.todo\.md$/.test(name))
      .map((name) => name.slice(0, 10))
      .filter((day) => day < today)
      .sort()
      .reverse();
    const all: TodoItem[] = [];
    for (const day of days) all.push(...(await this.itemsOf("daily", binding, day)));
    return all;
  }

  formatList(result: { items: TodoItem[]; total: number; truncated: boolean; defaultView: boolean; hint: string | null }): string {
    const { items, total, defaultView } = result;
    if (items.length === 0) {
      const hint = result.hint ? `\n${result.hint}` : "";
      return defaultView
        ? `待办（默认视图）：没有需要关注的未完成待办（逾期/今日到期/当前项目/重要紧急）。${hint}`
        : `待办：没有匹配的条目。${hint}`;
    }
    const head = defaultView
      ? `待办（默认视图：逾期/今日到期/当前项目未完成/重要紧急，最多 ${DEFAULT_VIEW_LIMIT} 条）`
      : `待办（共 ${total} 条）`;
    const lines = items.map((item) => {
      const tags = [`[${item.target}]`];
      if (item.past === true) tags.push(`[过往 ${item.day}]`);
      if (item.quadrant) tags.push(`[${item.quadrant}]`);
      if (item.due !== null) tags.push(item.due < startOfDay() ? `[逾期 ${item.due}]` : `[${item.due}]`);
      if (item.status !== "pending") tags.push(`[${item.status}]`);
      if (item.cat) tags.push(`[${item.cat}]`);
      return `- ${tags.join(" ")} ${item.text.split("\n")[0]}（id: ${item.id}）`;
    });
    const hint = result.hint ? `\n${result.hint}` : "";
    return `${head}\n${lines.join("\n")}\ntag 含义：q1-q4 = 四象限；due = 截止；status = 状态。后续用 dtodo action=done/update/remove 加 id 操作。${hint}`;
  }
}
