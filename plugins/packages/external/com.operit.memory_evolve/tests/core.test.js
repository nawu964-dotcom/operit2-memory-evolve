// Local sanity checks for the memory core (run with node, no host runtime).
// Uses an in-memory FileIO so the same code paths as the plugin are exercised.
const path = require("path");
const assert = require("assert");
const { MemoryStore, ArchiveStore, SuggestionQueue, parseEntries, extractEntryDate } = require("../dist/store.js");
const { TodoStore } = require("../dist/todo.js");
const { renderSnapshot } = require("../dist/snapshot.js");

function memoryIO() {
  const files = new Map();
  return {
    files,
    async readText(p) { return files.has(p) ? files.get(p) : null; },
    async ensureDir() {},
    async writeText(p, c) { files.set(p, c); },
    async listNames(dir) {
      const out = [];
      for (const key of files.keys()) {
        if (key.startsWith(dir + "/")) out.push(key.slice(dir.length + 1));
      }
      return out;
    },
  };
}

(async () => {
  const io = memoryIO();
  const root = "/data/memory_evolve";
  const store = new MemoryStore(io, root);
  const binding = { base: "/workspace/demo", workspace: true };
  const local = { base: "/local", workspace: false };

  // add / duplicate / list
  let r = await store.add("memory", "全局约定：部署端口 8080", binding);
  assert.strictEqual(r.ok, true);
  r = await store.add("memory", "全局约定：部署端口 8080", binding);
  assert.strictEqual(r.duplicate, true);
  r = await store.add("user", "用户偏好简洁沟通", binding);
  assert.strictEqual(r.ok, true);

  const entries = await store.entriesOf("memory", binding);
  assert.strictEqual(entries.length, 1);
  assert.ok(/^\[\d{4}-\d{2}-\d{2}\] 全局约定/.test(entries[0]), "date stamp: " + entries[0]);
  assert.strictEqual(extractEntryDate(entries[0]) !== null, true);

  // replace requires unique substring
  r = await store.replace("memory", "不存在的内容", "x", binding);
  assert.strictEqual(r.ok, false);
  r = await store.replace("memory", "8080", "全局约定：部署端口 9090", binding);
  assert.strictEqual(r.ok, true);
  assert.ok((await store.entriesOf("memory", binding))[0].includes("9090"));

  // remove
  r = await store.remove("memory", "9090", binding);
  assert.strictEqual(r.ok, true);
  assert.strictEqual((await store.entriesOf("memory", binding)).length, 0);

  // project isolation by workspace vs local
  await store.add("key", "项目A的约定", binding);
  await store.add("project", "项目A进展：完成核心存储", binding);
  await store.add("daily", "今天做了记忆移植", binding);
  assert.strictEqual((await store.entriesOf("key", binding)).length, 1);
  assert.strictEqual((await store.entriesOf("key", local)).length, 0, "different binding isolation");
  assert.strictEqual((await store.entriesOf("daily", binding)).length, 1);

  // query filters
  const q = await store.query("project", binding, { filter: "核心存储" });
  assert.strictEqual(q.entries.length, 1);
  const q2 = await store.query("daily", binding, { since: "2000-01-01", until: "2999-12-31" });
  assert.strictEqual(q2.entries.length, 1);

  // drift guard: manual edits make the file non-canonical -> replace refuses
  io.files.set(store.pathOf("memory", binding), "手动内容没有分隔符");
  r = await store.replace("memory", "手动", "x", binding);
  assert.strictEqual(r.ok, false);

  // archive: memory -> archive -> remove
  io.files.set(store.pathOf("memory", binding), "");
  await store.add("memory", "可归档的旧事实", binding);
  const archive = new ArchiveStore(io, store);
  const peek = await store.peek("memory", "可归档", binding);
  assert.strictEqual(peek.ok, true);
  const app = await archive.append("memory", peek.removed, binding);
  assert.strictEqual(app.ok, true);
  assert.strictEqual((await archive.entriesOf("memory", binding)).length, 1);

  // suggestion queue
  const queue = new SuggestionQueue(io, root + "/SUGGESTIONS.jsonl");
  await queue.append({ id: "1", target: "key", content: "待确认的项目约定", reason: "r", createdAt: 1 });
  await queue.append({ id: "2", target: "key", content: "第二条", reason: "r", createdAt: 2 });
  let qs = await queue.read();
  assert.strictEqual(qs.length, 2);
  await queue.mutate((list) => list.splice(0, 1));
  qs = await queue.read();
  assert.strictEqual(qs.length, 1);

  // todo lifecycle
  const todo = new TodoStore(io, root, store);
  const added = await todo.addTodo("project", "把二级面板部署到手机", { quadrant: "q1", due: "2026-12-31", cat: "工作" }, binding);
  assert.strictEqual(added.ok, true);
  assert.ok(added.id);
  let list = await todo.listTodos(["life", "work", "project", "daily"], {}, binding);
  assert.strictEqual(list.items.length, 1);
  const updated = await todo.updateTodo("project", added.id, { status: "done" }, binding);
  assert.strictEqual(updated.ok, true);
  list = await todo.listTodos(["life", "work", "project", "daily"], { all: true }, binding);
  assert.strictEqual(list.items[0].status, "done");
  assert.ok(list.items[0].doneAt, "done stamp present");
  const removed = await todo.removeTodo("project", added.id, binding);
  assert.strictEqual(removed.ok, true);

  // removeExact (UI browser delete path)
  await store.add("memory", "可精确删除的条目", binding);
  let exactEntries = await store.entriesOf("memory", binding);
  const exactResult = await store.removeExact("memory", exactEntries[exactEntries.length - 1], binding);
  assert.strictEqual(exactResult.ok, true);
  assert.strictEqual((await store.entriesOf("memory", binding)).length, exactEntries.length - 1);

  // snapshot includes global + key, excludes project/daily bodies
  const snap = await renderSnapshot(store, binding, {
    memoryEnabled: true, reviewEnabled: true, reviewInterval: 10, turnsSinceReview: 3, todoEnabled: true,
    dueTodos: ["[project] 逾期 2026-01-01 部署（id: abc12345）"],
  });
  assert.ok(snap.includes("用户档案"), "user section present: " + snap.slice(0, 200));
  assert.ok(snap.includes("项目关键记忆"), "key section present");
  assert.ok(snap.includes("需要关注的待办"), "due todo section present");
  assert.ok(!snap.includes("今天做了记忆移植"), "daily log body must not be injected");
  console.log("ALL CORE CHECKS PASSED");
})().catch((error) => {
  console.error("CHECK FAILED:", error);
  process.exit(1);
});
