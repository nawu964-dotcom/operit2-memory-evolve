// The METADATA block is prepended to dist/tools.js by scripts/build.py.
import type { MemoryToolArgs, ReviewArgs, TodoToolArgs } from "./runtime.js";

const IPC = {
  memory: "memory_evolve.memory",
  todo: "memory_evolve.todo",
  review: "memory_evolve.review",
} as const;

/** Reads the current conversation id supplied by the host runtime. */
function chatId(): string | null {
  return typeof getChatId === "function" ? getChatId() ?? null : null;
}

/** Reads/writes the five memory tracks through the single main-runtime owner. */
export async function memory(args: MemoryToolArgs): Promise<Record<string, unknown>> {
  return ToolPkg.ipc.call<{ request: MemoryToolArgs; chatId: string | null }, Record<string, unknown>>(
    IPC.memory,
    { request: args, chatId: chatId() },
    { targetRuntime: "main" },
  );
}

/** Four-track todo tool. */
export async function dtodo(args: TodoToolArgs): Promise<Record<string, unknown>> {
  return ToolPkg.ipc.call<{ request: TodoToolArgs; chatId: string | null }, Record<string, unknown>>(
    IPC.todo,
    { request: args, chatId: chatId() },
    { targetRuntime: "main" },
  );
}

/** Review queue operations and review-complete marker. */
export async function memory_review(args: ReviewArgs): Promise<Record<string, unknown>> {
  return ToolPkg.ipc.call<{ request: ReviewArgs; chatId: string | null }, Record<string, unknown>>(
    IPC.review,
    { request: args, chatId: chatId() },
    { targetRuntime: "main" },
  );
}
