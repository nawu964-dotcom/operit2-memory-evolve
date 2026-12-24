# 记忆进化 · Memory Evolve

移植自 [dsh-memory-evolve](https://github.com/csyangwen/dsh-memory-evolve) 的长期记忆插件，运行在 Operit2 的 ToolPkg 公共接口之上（API 2.0.1）。

- 下载：**[v0.2.0](https://github.com/nawu964-dotcom/operit2-memory-evolve/releases/download/v0.2.0/com.operit.memory_evolve-0.2.0.toolpkg)**（`com.operit.memory_evolve-0.2.0.toolpkg`）
- 仓库：https://github.com/nawu964-dotcom/operit2-memory-evolve

## 功能

- **五轨长期记忆**：`user` 用户档案、`memory` 全局事实、`key` 项目关键记忆、`project` 项目日志、`daily` 每日日志。
  条目以 `§` 分隔，自动加盖日期戳；写入带提示注入扫描；`replace`/`remove` 要求唯一子串匹配，并对手工编辑过的文件拒绝整文件重写。
- **跨轨搜索**：`memory action=search filter=关键词` 一次扫描五个轨和三份归档，返回命中轨与条目。
- **系统提示快照注入**：`user` / `memory` / `key` 通过 `registerSystemPromptComposeHook` 注入；还会列出“需要关注的待办”（逾期 / 今日到期 / 当前项目未完成），`project` 与 `daily` 不注入（避免每轮破坏提示缓存），由 AI 用 `memory` 工具按需查询。
- **待办（dtodo）**：四轨 `life` / `work` / `project` / `daily`，支持四象限、截止日期、状态与分类；默认列表只给需要关注的条目。
- **自动日志总结**：AI 回复落盘后入队，60 秒宿主时钟用 `Tools.Chat.call({functionType:"MEMORY"})` 生成一句进展，追加到项目日志与每日日志；队列持久化，失败可在设置页重试。
- **记忆审查队列**：AI 写入 `key` 轨时先进入 `SUGGESTIONS.jsonl` 待确认队列，用户在设置页采纳 / 归档 / 拒绝；`memory_review` 工具提供同样操作，并可把某会话的审查计数归零。
- **简易设置页**：开关（快照注入 / 记忆审查 / 待办 / 自动日志总结，含日志总结队列与重试）、各轨条目数、记忆内容浏览与逐条删除（五轨 + 三份归档）、待确认队列浏览与操作。

## 工具

| 工具 | 说明 |
| --- | --- |
| `memory` | 五轨记忆读写：`add / replace / remove / archive / list / expand / search` |
| `dtodo` | 四轨待办：`list / add / done / update / remove` |
| `memory_review` | 待确认队列：`list / approve / archive / reject / done` |

## 数据位置

`ToolPkg.getSpaceDataDir()/memory_evolve/`

```text
MEMORY.md / USER.md / MEMORY-archive.md / USER-archive.md
daily/YYYY-MM-DD.md            每日日志
projects/<hash>/KEY.md         项目关键记忆（注入）
projects/<hash>/MEMORY.md      项目日志（不注入）
projects/<hash>/TODOS.md       项目待办
TODOS-life.md / TODOS-work.md
daily/YYYY-MM-DD.todo.md       当日待办
SUGGESTIONS.jsonl              待确认队列
```

工作区由 `registerPromptFinalizeHook` 在每次发送前记录到设置里；没有工作区的会话共用 `projects/_local/`。

## 本版本未包含（原插件其余部分）

Git 分支感知与记忆同步、Web 服务端 API 与十几个 Tab 页面、Advisor 会话评审、书签/分支、无限画布、COI 外部 AI 调度、IM 渠道通知、技能管理。

## 更新日志

见仓库根目录 [CHANGELOG.md](../../../../CHANGELOG.md)。

## 开发

```bash
npm run build   # tsc → dist/
node tests/core.test.js     # 核心存储/待办/快照的本地断言检查
node tests/runtime.test.js  # 跨轨搜索/浏览/删除的断言检查
```
