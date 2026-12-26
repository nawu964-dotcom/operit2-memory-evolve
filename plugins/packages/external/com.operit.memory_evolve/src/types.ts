/**
 * Shared plain types and text helpers for the Memory Evolve core.
 * All file access goes through the host VFS (Tools.Files), so every
 * operation that previously used node:fs is asynchronous here.
 */

export type MemoryTarget = "memory" | "user" | "key" | "project" | "daily";

export const ENTRY_DELIMITER = "\n§\n";

/** Where the current conversation lives; captured from prompt hooks. */
export interface Binding {
  /** VFS directory that owns project-scoped memory (workspace or chat output). */
  base: string;
  /** True when the base is a real workspace directory. */
  workspace: boolean;
  /** Explicit projects/<dir> name (used by the settings page project picker). */
  projectDir?: string;
  /**
   * Fixed daily file name (YYYY-MM-DD.md) for background summary jobs. Left
   * unset by normal tool calls, so the daily track keeps using today's file.
   */
  dailyFile?: string;
}

export interface MemoryEntryRow {
  date: string | null;
  text: string;
}

/** Shared date validation for YYYY-MM-DD tool arguments (since / until / due / date). */
export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

export function startOfDay(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function timeStamp(date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/** Stable short hash of a workspace path (djb2, 8 hex chars). */
export function projectHash(path: string): string {
  let h = 5381;
  for (let i = 0; i < path.length; i++) h = ((h * 33) ^ path.charCodeAt(i)) >>> 0;
  return h.toString(16).padStart(8, "0");
}

/** Last path segment, used as the human-readable project label in daily logs. */
export function projectLabel(path: string | null | undefined): string {
  if (!path) return "";
  const trimmed = path.replace(/\/+$/, "");
  const leaf = trimmed.slice(trimmed.lastIndexOf("/") + 1);
  return leaf.slice(0, 40);
}
