/**
 * Minimal VFS surface used by the memory core. Production wires this to
 * Tools.Files; local unit checks inject an in-memory implementation.
 */
export interface FileIO {
  /** Returns file text, or null when the file does not exist. */
  readText(path: string): Promise<string | null>;
  /** Creates parent directories as needed. Throws on host failure. */
  ensureDir(path: string): Promise<void>;
  /** Replaces the whole file content. Throws on host failure. */
  writeText(path: string, content: string): Promise<void>;
  /** Returns directory entries, or [] when the directory is missing. */
  listNames(path: string): Promise<string[]>;
}

/** VFS path join that never introduces a double slash. */
export function vfsJoin(base: string, leaf: string): string {
  return base.replace(/\/+$/, "") + "/" + leaf.replace(/^\/+/, "");
}

/** Parent directory of a VFS path. */
export function vfsDirname(path: string): string {
  const trimmed = path.replace(/\/+$/, "");
  const index = trimmed.lastIndexOf("/");
  return index <= 0 ? "/" : trimmed.slice(0, index);
}
