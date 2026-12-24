// Runtime-level checks with a stubbed host: exercises browseMemory and the
// cross-track search action end to end (no Operit runtime needed).
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const root = fs.mkdtempSync(path.join(os.tmpdir(), "memevolve-"));
const configStore = {};

global.PluginConfig = {
  async use(name, defaults) {
    assert.strictEqual(name, "settings");
    if (!configStore[name]) configStore[name] = { ...defaults };
    return configStore[name];
  },
  async flush() {},
};
global.ToolPkg = { getSpaceDataDir: () => root };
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
};

const { memoryAction, browseMemory } = require("../dist/runtime.js");

(async () => {
  // write into two different tracks then search across them
  let r = await memoryAction({ action: "add", target: "memory", content: "关键字 quokka-77 在全局" }, null);
  assert.strictEqual(r.ok, true);
  r = await memoryAction({ action: "add", target: "daily", content: "关键字 quokka-77 在每日" }, null);
  assert.strictEqual(r.ok, true);
  const search = await memoryAction({ action: "search", filter: "quokka-77" }, null);
  assert.strictEqual(search.ok, true, JSON.stringify(search));
  assert.strictEqual(search.hits.length, 2, JSON.stringify(search.hits));
  assert.ok(search.hits.some((hit) => hit.target === "memory"));
  assert.ok(search.hits.some((hit) => hit.target === "daily"));

  // search without a filter is rejected with a message
  const empty = await memoryAction({ action: "search" }, null);
  assert.strictEqual(empty.ok, false);

  // browse: list one track, then delete by index
  const listed = await browseMemory({ target: "memory" });
  assert.strictEqual(listed.ok, true);
  assert.strictEqual(listed.entries.length, 1);
  const removed = await browseMemory({ target: "memory", index: 0 });
  assert.strictEqual(removed.ok, true);
  const after = await browseMemory({ target: "memory" });
  assert.strictEqual(after.entries.length, 0);

  console.log("RUNTIME CHECKS PASSED");
})().catch((error) => {
  console.error("CHECK FAILED:", error);
  process.exit(1);
});
