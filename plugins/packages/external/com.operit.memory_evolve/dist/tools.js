"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.memory = memory;
exports.dtodo = dtodo;
exports.memory_review = memory_review;
const IPC = {
    memory: "memory_evolve.memory",
    todo: "memory_evolve.todo",
    review: "memory_evolve.review",
};
/** Reads the current conversation id supplied by the host runtime. */
function chatId() {
    return typeof getChatId === "function" ? getChatId() ?? null : null;
}
/** Reads/writes the five memory tracks through the single main-runtime owner. */
async function memory(args) {
    return ToolPkg.ipc.call(IPC.memory, { request: args, chatId: chatId() }, { targetRuntime: "main" });
}
/** Four-track todo tool. */
async function dtodo(args) {
    return ToolPkg.ipc.call(IPC.todo, { request: args, chatId: chatId() }, { targetRuntime: "main" });
}
/** Review queue operations and review-complete marker. */
async function memory_review(args) {
    return ToolPkg.ipc.call(IPC.review, { request: args, chatId: chatId() }, { targetRuntime: "main" });
}
