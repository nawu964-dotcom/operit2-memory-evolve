"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.onMemorySnapshot = onMemorySnapshot;
exports.onMemoryBinding = onMemoryBinding;
exports.onMemoryMessage = onMemoryMessage;
exports.onMemoryClock = onMemoryClock;
exports.registerToolPkg = registerToolPkg;
/**
 * Memory Evolve — main runtime entry.
 *
 * Registers:
 *   - system prompt compose hook (memory snapshot injection)
 *   - prompt finalize hook (capture the workspace binding per chat)
 *   - chat message hook (count user turns toward the review checkpoint)
 *   - Compose DSL settings page + navigation entries
 *   - IPC handlers that own all storage access
 */
const settings_ui_js_1 = __importDefault(require("./settings.ui.js"));
const runtime_js_1 = require("./runtime.js");
// Handlers are registered while the main module loads, the same moment the
// host loads this package's main entry (mirrors daily_life / coding_suite).
(0, runtime_js_1.installMainRuntime)();
/** System prompt compose: append the memory snapshot to the assembled prompt. */
async function onMemorySnapshot(event) {
    const payload = event.eventPayload;
    if (payload.stage !== "compose_system_prompt_sections")
        return null;
    if (payload.promptFunctionType !== "CHAT")
        return null;
    if (!payload.chatId)
        return null;
    if (typeof payload.systemPrompt !== "string")
        return null;
    // The compose stage runs before the finalize stage writes the binding, so a
    // project switch would otherwise inject the previous project's memory for one
    // turn. The hook payload carries this turn's authoritative workspace path.
    const workspacePath = typeof payload.workspacePath === "string" ? payload.workspacePath : "";
    let snapshot = "";
    try {
        snapshot = await ToolPkg.ipc.call(runtime_js_1.IPC.snapshot, { chatId: payload.chatId, workspacePath }, { targetRuntime: "main" });
    }
    catch {
        // A failed snapshot must never break the prompt compose hook.
        return null;
    }
    if (snapshot === "")
        return null;
    return { systemPrompt: payload.systemPrompt + "\n\n" + snapshot };
}
/** Prompt finalize: record the workspace (or output dir) binding for this conversation.
 *  Mirrors coding_suite: metadata carries the host-owned roots used by file tools. */
async function onMemoryBinding(event) {
    const payload = event.eventPayload;
    if (payload.stage !== "before_send_to_model")
        return null;
    if (!payload.chatId)
        return null;
    const metadata = (payload.metadata ?? {});
    const workspace = metadata["workspacePath"];
    const output = metadata["outputPath"];
    const base = typeof workspace === "string" && workspace.trim() !== ""
        ? { path: workspace, workspace: true }
        : typeof output === "string" && output.trim() !== ""
            ? { path: output, workspace: false }
            : null;
    if (base === null)
        return null;
    await ToolPkg.ipc.call(runtime_js_1.IPC.binding, { chatId: payload.chatId, base: base.path, workspace: base.workspace }, { targetRuntime: "main" });
    return null;
}
/** Persisted user messages advance the review turn counter. */
async function onMemoryMessage(event) {
    if (event.eventName !== "message_persisted")
        return;
    const payload = event.eventPayload;
    if (!payload.chatId)
        return;
    if (payload.sender === "user") {
        await ToolPkg.ipc.call(runtime_js_1.IPC.tick, { chatId: payload.chatId }, { targetRuntime: "main" });
        return;
    }
    if (payload.sender === "ai" || payload.sender === "assistant") {
        // Queue the finalized reply for the background log summarizer.
        await ToolPkg.ipc.call(runtime_js_1.IPC.summary, {
            chatId: payload.chatId,
            timestamp: payload.timestamp ?? Date.now(),
            sender: payload.sender,
            content: payload.content ?? "",
        }, { targetRuntime: "main" });
    }
}
/** Host minute clock: advances one queued summary job at a time. */
async function onMemoryClock() {
    await ToolPkg.ipc.call("memory_evolve.summaryTick", {}, { targetRuntime: "main" });
}
/** Registers every hook and UI route for this ToolPkg. */
function registerToolPkg() {
    ToolPkg.registerSystemPromptComposeHook({ id: "memory-evolve-snapshot", function: onMemorySnapshot });
    ToolPkg.registerPromptFinalizeHook({ id: "memory-evolve-binding", function: onMemoryBinding });
    ToolPkg.registerChatMessageHook({ id: "memory-evolve-turn-count", function: onMemoryMessage });
    ToolPkg.registerHostEventHook({
        id: "memory-evolve-summary-clock",
        source: "interval",
        trigger: { kind: "interval", intervalMs: 60000 },
        function: onMemoryClock,
    });
    const title = { zh: "记忆进化", en: "Memory Evolve" };
    const route = "toolpkg:com.operit.memory_evolve:ui:settings";
    ToolPkg.registerUiRoute({
        id: "settings",
        route,
        title,
        runtime: "compose_dsl",
        screen: settings_ui_js_1.default,
    });
    ToolPkg.registerNavigationEntry({
        id: "memory-evolve-settings",
        route,
        surface: "toolbox",
        icon: "Psychology",
        order: 150,
        title,
    });
    ToolPkg.registerNavigationEntry({
        id: "memory-evolve-settings-sidebar",
        route,
        surface: "main_sidebar_plugins",
        icon: "Psychology",
        order: 150,
        title,
    });
    return true;
}
