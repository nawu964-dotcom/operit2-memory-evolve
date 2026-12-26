// 1.0.8 via-IPC checks: load the compiled main runtime against a simulated
// host whose only exchange is ToolPkg.ipc.call(channel, payload, meta), so the
// settings-page channels are exercised through the full registry path instead
// of calling exported handlers directly.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const root = fs.mkdtempSync(path.join(os.tmpdir(), "memevolve-ipc-"));
const configStore = {};

global.PluginConfig = {
  async use(name, defaults) {
    assert.strictEqual(name, "settings");
    if (!configStore[name]) configStore[name] = { ...defaults };
    return configStore[name];
  },
  async flush() {},
};

const handlers = new Map();
global.ToolPkg = {
  getSpaceDataDir: () => root,
  ipc: {
    on(channel, handler) {
      handlers.set(channel, handler);
      return () => handlers.delete(channel);
    },
    async call(channel, payload, meta) {
      const handler = handlers.get(channel);
      if (!handler) throw new Error(`no handler for ${channel}`);
      return handler(payload, meta);
    },
  },
};

global.Tools = {
  Files: {
    async exists(p) {
      if (!fs.existsSync(p)) return { exists: false, isDirectory: false };
      return { exists: true, isDirectory: fs.statSync(p).isDirectory() };
    },
    async read(p) {
      return { content: fs.readFileSync(p, "utf8") };
    },
    async mkdir(p) {
      fs.mkdirSync(p, { recursive: true });
      return { successful: true };
    },
    async write(p, content) {
      fs.writeFileSync(p, content);
      return { operation: { successful: true } };
    },
    async list(p) {
      return { entries: fs.readdirSync(p).map((name) => ({ name })) };
    },
  },
  Chat: {
    async getMessages() {
      return { messages: [] };
    },
    async call() {
      return { text: "- 测试总结" };
    },
  },
};

const runtime = require("../dist/runtime.js");
const pageState = require("../dist/pageState.js");
runtime.installMainRuntime();

/** Meta as the host attaches it: the Compose DSL screen of this package calling main. */
const UI_META = {
  channel: "memory_evolve.reviewUi",
  callerContextKey: "toolpkg_compose_dsl:com.operit.memory_evolve:ui:settings:session:0",
  currentContextKey: "toolpkg_main:com.operit.memory_evolve",
  currentRuntime: "main",
};
const MAIN_META = {
  channel: "memory_evolve.reviewUi",
  callerContextKey: "toolpkg_main:com.operit.memory_evolve",
  currentContextKey: "toolpkg_main:com.operit.memory_evolve",
  currentRuntime: "main",
};
const SANDBOX_META = {
  channel: "memory_evolve.reviewUi",
  callerContextKey: "toolpkg_sandbox:com.operit.memory_evolve:tool:memory_review",
  currentContextKey: "toolpkg_main:com.operit.memory_evolve",
  currentRuntime: "main",
};

const call = (channel, payload, meta) => ToolPkg.ipc.call(channel, payload, meta);

(async () => {
  // --- 1. reviewUi list / approve / archive / reject / assign over IPC (UI caller)
  // enqueue two key suggestions under the shared _local project
  await call("memory_evolve.binding", { chatId: "chat-ipc", base: "", workspace: false }, MAIN_META);
  const cfg = await runtime.settings();
  cfg.bindings["chat-ipc"] = { base: path.join(root, "memory_evolve"), workspace: false };
  await call("memory_evolve.memory", { request: { action: "add", target: "key", content: "ipc 关键项一" }, chatId: "chat-ipc" }, MAIN_META);
  await call("memory_evolve.memory", { request: { action: "add", target: "key", content: "ipc 关键项二" }, chatId: "chat-ipc" }, MAIN_META);

  const listed = await call("memory_evolve.reviewUi", { action: "list", project: "_local" }, UI_META);
  assert.strictEqual(listed.ok, true, JSON.stringify(listed));
  assert.strictEqual(listed.items.length, 2, JSON.stringify(listed.items));

  // non-UI callers are rejected at the handler boundary (source isolation)
  for (const meta of [MAIN_META, SANDBOX_META, { channel: "memory_evolve.reviewUi" }]) {
    const denied = await call(
      "memory_evolve.reviewUi",
      { action: "approve", ids: [listed.items[0].id], project: "_local", entryProject: "_local" },
      meta,
    );
    assert.strictEqual(denied.ok, false, JSON.stringify(denied));
    assert.ok(denied.message.includes("设置页面"), denied.message);
  }
  // nothing was consumed by the rejected calls
  assert.strictEqual((await call("memory_evolve.reviewUi", { action: "list", project: "_local" }, UI_META)).items.length, 2);

  // UI caller: approve one, archive one
  const approved = await call(
    "memory_evolve.reviewUi",
    { action: "approve", ids: [listed.items[0].id], project: "_local", entryProject: "_local" },
    UI_META,
  );
  assert.strictEqual(approved.ok, true, JSON.stringify(approved));
  assert.ok(approved.message.includes("已采纳 1 条"), approved.message);
  const archived = await call(
    "memory_evolve.reviewUi",
    { action: "archive", ids: [listed.items[1].id], project: "_local", entryProject: "_local" },
    UI_META,
  );
  assert.strictEqual(archived.ok, true, JSON.stringify(archived));
  assert.ok(archived.message.includes("已归档 1 条"), archived.message);
  assert.strictEqual((await call("memory_evolve.reviewUi", { action: "list", project: "_local" }, UI_META)).items.length, 0);

  // reject with a mismatched entry project: nothing handled ⇒ ok:false (意见 3)
  await call("memory_evolve.memory", { request: { action: "add", target: "key", content: "ipc 待拒绝项" }, chatId: "chat-ipc" }, MAIN_META);
  const listed2 = await call("memory_evolve.reviewUi", { action: "list", project: "_local" }, UI_META);
  assert.strictEqual(listed2.items.length, 1, JSON.stringify(listed2.items));
  const badReject = await call(
    "memory_evolve.reviewUi",
    { action: "reject", ids: [listed2.items[0].id], project: "_local", entryProject: "deadbeef" },
    UI_META,
  );
  assert.strictEqual(badReject.ok, false, JSON.stringify(badReject));
  assert.ok(badReject.message.includes("没有拒绝任何条目"), badReject.message);
  assert.strictEqual((await call("memory_evolve.reviewUi", { action: "list", project: "_local" }, UI_META)).items.length, 1);
  // the real reject (matching project) succeeds
  const rejected = await call(
    "memory_evolve.reviewUi",
    { action: "reject", ids: [listed2.items[0].id], project: "_local", entryProject: "_local" },
    UI_META,
  );
  assert.strictEqual(rejected.ok, true, JSON.stringify(rejected));
  assert.ok(rejected.message.includes("已拒绝 1 条"), rejected.message);

  // assign: an unassigned legacy entry can only be attributed from the unassigned bucket
  fs.appendFileSync(
    path.join(root, "memory_evolve", "SUGGESTIONS.jsonl"),
    JSON.stringify({ id: "ipc-legacy", target: "key", content: "来源不明项", reason: "r", createdAt: 1 }) + "\n",
  );
  const unassigned = await call("memory_evolve.reviewUi", { action: "list", project: "__unassigned__" }, UI_META);
  assert.strictEqual(unassigned.ok, true, JSON.stringify(unassigned));
  assert.strictEqual(unassigned.items.length, 1);
  const assigned = await call(
    "memory_evolve.reviewUi",
    { action: "assign", ids: ["ipc-legacy"], project: "__unassigned__", entryProject: "__unassigned__", target: "_local" },
    UI_META,
  );
  assert.strictEqual(assigned.ok, true, JSON.stringify(assigned));
  const afterAssign = await call("memory_evolve.reviewUi", { action: "list", project: "_local" }, UI_META);
  assert.ok(afterAssign.items.some((item) => item.id === "ipc-legacy"), JSON.stringify(afterAssign.items));

  // --- 2. browse delete: stale page project rejected by the backend, page rule never sends it (意见 2)
  await call("memory_evolve.memory", { request: { action: "add", target: "memory", content: "browse-ipc-条目" }, chatId: null }, MAIN_META);
  const listed3 = await call("memory_evolve.browse", { target: "memory", project: "_local" }, UI_META);
  assert.strictEqual(listed3.ok, true, JSON.stringify(listed3));
  const entry = listed3.entries.find((e) => e.includes("browse-ipc-条目"));
  assert.ok(entry !== undefined, JSON.stringify(listed3.entries));
  const staleDelete = await call("memory_evolve.browse", { target: "memory", entry, project: "deadbeef" }, UI_META);
  assert.strictEqual(staleDelete.ok, false, JSON.stringify(staleDelete));
  // page-side rule: a list loaded under _local is cleared (null) once the page switches to another project
  assert.strictEqual(pageState.browseDeleteProject("_local", "_local"), "_local");
  assert.strictEqual(pageState.browseDeleteProject("_local", "deadbeef"), null);
  assert.strictEqual(pageState.browseDeleteProject("", "_local"), null);
  assert.strictEqual(pageState.queueActionProject("_local", "_local"), "_local");
  assert.strictEqual(pageState.queueActionProject("_local", "deadbeef"), null);
  const goodDelete = await call("memory_evolve.browse", { target: "memory", entry, project: "_local" }, UI_META);
  assert.strictEqual(goodDelete.ok, true, JSON.stringify(goodDelete));

  // --- 3. settings save / summary retry / delete failed job over IPC (意见 4)
  const saved = await call("memory_evolve.settings", { action: "save", patch: { todoEnabled: false } }, UI_META);
  assert.strictEqual(saved.todoEnabled, false, JSON.stringify(saved));
  await call("memory_evolve.settings", { action: "save", patch: { todoEnabled: true } }, UI_META);

  const settingsCfg = await runtime.settings();
  settingsCfg.jobs = [
    { id: "ipc-f1", chatId: "chat-ipc", timestamp: 1, turns: [], summary: null, error: "缺少原对话片段，无法生成总结；可在设置页删除该失败任务，或重新触发一次回复。", createdAt: 1, binding: { base: path.join(root, "memory_evolve"), workspace: false, projectDir: "_local" } },
    { id: "ipc-f2", chatId: "chat-ipc", timestamp: 3, turns: [], summary: null, error: "任务缺少项目绑定，无法安全写入，请删除该任务。", createdAt: 3, binding: { base: path.join(root, "memory_evolve"), workspace: false, projectDir: "_local" } },
    { id: "ipc-p1", chatId: "chat-ipc", timestamp: 2, turns: [{ kind: "user", content: "q" }], summary: null, error: null, createdAt: 2, binding: { base: path.join(root, "memory_evolve"), workspace: false, projectDir: "_local" } },
  ];
  const viewWithFailures = await call("memory_evolve.settings", { action: "read" }, UI_META);
  assert.ok(Array.isArray(viewWithFailures.failedJobs) && viewWithFailures.failedJobs.length === 2, JSON.stringify(viewWithFailures.failedJobs));
  assert.strictEqual(viewWithFailures.failedJobs[0].id, "ipc-f1");

  // delete one failed job: only that job goes, the pending one survives
  const deleted = await call("memory_evolve.settings", { action: "deleteJobs", ids: ["ipc-f1"] }, UI_META);
  assert.deepStrictEqual(settingsCfg.jobs.map((j) => j.id), ["ipc-f2", "ipc-p1"], JSON.stringify(settingsCfg.jobs));
  assert.ok(!deleted.failedJobs || deleted.failedJobs.every((j) => j.id !== "ipc-f1"), JSON.stringify(deleted.failedJobs));
  // pending job id cannot be deleted through this action
  await call("memory_evolve.settings", { action: "deleteJobs", ids: ["ipc-p1"] }, UI_META);
  assert.ok(settingsCfg.jobs.some((j) => j.id === "ipc-p1"), JSON.stringify(settingsCfg.jobs));

  // retry keeps the job (error cleared, retained) — it is no longer deletable as a failed job
  const retried = await call("memory_evolve.settings", { action: "retry" }, UI_META);
  assert.strictEqual(settingsCfg.jobs.find((j) => j.id === "ipc-f2").error, null, JSON.stringify(settingsCfg.jobs));
  assert.strictEqual(settingsCfg.jobs.find((j) => j.id === "ipc-f2").retained, true);
  assert.ok(!retried.failedJobs || retried.failedJobs.length === 0, JSON.stringify(retried.failedJobs));

  // --- 4. snapshot via IPC carries this turn's workspace path
  const wsA = "/ws/ipcA";
  const wsB = "/ws/ipcB";
  const { projectHash } = require("../dist/types.js");
  for (const [ws, marker] of [[wsA, "IPC-KEY-A"], [wsB, "IPC-KEY-B"]]) {
    const dir = path.join(root, "memory_evolve", "projects", projectHash(ws));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "KEY.md"), `[2026-12-01] ${marker}\n`);
  }
  await call("memory_evolve.binding", { chatId: "chat-snap", base: wsA, workspace: true }, MAIN_META);
  const snap = await call("memory_evolve.snapshot", { chatId: "chat-snap", workspacePath: wsB }, MAIN_META);
  assert.ok(snap.includes("IPC-KEY-B"), snap);
  assert.ok(!snap.includes("IPC-KEY-A"), snap);
  assert.strictEqual(settingsCfg.bindings["chat-snap"].base, wsB, JSON.stringify(settingsCfg.bindings["chat-snap"]));

  console.log("IPC CHECKS PASSED");
})().catch((error) => {
  console.error("IPC CHECK FAILED:", error);
  process.exit(1);
});
