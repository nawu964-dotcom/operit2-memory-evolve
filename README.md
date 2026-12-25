# 记忆进化 · Memory Evolve

**让 Operit2 里的 AI 记住你、管住待办，还能自己把进展写成日志。**

五轨长期记忆（用户档案 / 全局记忆 / 项目关键记忆 / 项目日志 / 每日日志）+ 四轨待办 + 记忆审查确认队列，带一个简易设置页。

> Operit2 插件 · `com.operit.memory_evolve` · ToolPkg API 2.0.1 · MIT

移植自 [dsh-memory-evolve](https://github.com/csyangwen/dsh-memory-evolve) 的一期功能（DeepSeek Harness 版）。

---

## 下载

- **最新版 [v1.0.4](https://github.com/nawu964-dotcom/operit2-memory-evolve/releases/download/v1.0.4/com.operit.memory_evolve-1.0.4.toolpkg)** — `com.operit.memory_evolve-1.0.4.toolpkg`
- 全部版本：[Releases](https://github.com/nawu964-dotcom/operit2-memory-evolve/releases)

SHA256 与字节数写在对应 Release 说明里。

## 解决什么问题

AI 的对话是一次性的：换个会话、隔一天，它就忘了你是谁、上次定过什么。

这个插件让 AI 有一套自己的“笔记本”：

- **用户档案**：你是谁、什么偏好、沟通习惯——每轮都看得到
- **全局事实**：环境、工具、通用约定
- **项目关键记忆**：当前项目的约定、决策、架构、踩坑，自动注入上下文；AI 想往里写必须先问你
- **项目日志 / 每日日志**：每轮进展自动记，不占上下文，需要时让 AI 去搜

## 功能

- **五轨记忆**：`user` / `memory` / `key` / `project` / `daily`。条目以 `§` 分隔、自动盖日期戳，写入带提示注入扫描；`replace` / `remove` 要求唯一子串匹配，手工改过的文件拒绝整文件重写（漂移保护）。
- **跨轨搜索**：`memory action=search filter=关键词` 一次扫描五个轨和三份归档，返回所在轨与条目。
- **系统提示快照注入**：`user` / `memory` / `key` 自动注入系统提示；同时列出“需要关注的待办”（逾期 / 今日到期 / 当前项目未完成）。`project` 与 `daily` 不注入，避免每轮改动破坏提示缓存。
- **四轨待办（dtodo）**：`life` / `work` / `project` / `daily`，四象限、截止日期、状态、分类；默认列表只给需要关注的那几条。
- **自动日志总结**：AI 回复落盘后入队，60 秒宿主时钟让模型生成一句进展，追加到项目日志与每日日志；队列持久化，失败可在设置页重试。
- **记忆审查队列**：AI 写 `key` 轨先进待确认队列（`SUGGESTIONS.jsonl`），你在设置页采纳 / 归档 / 拒绝才真正写入。
- **简易设置页**：开关（快照注入 / 记忆审查 / 待办 / 自动日志总结）、各轨条目数、记忆内容浏览与逐条删除、待确认队列操作。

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

没有绑定工作区的会话共用 `projects/_local/`。

## v1.0.4 更新内容

### 修复（1.0.1 ~ 1.0.4 自查 bug 与缺陷）

1. **待办元数据校验**：`quadrant` / `due` / `status` / `cat` 在 add 与 update 时校验，非法值直接拒绝；不再能通过 `due="2026-12-30] [status: done"` 之类的输入注入 tag 字段，也不会因一个错误状态把已完成条目打回 pending。
2. **手写待办保留**：没有 `[id: …]` 的手写待办不再被按 `null` id 去重合并；没有时间头的手写块原样保留。
3. **待办列表不再吞错**：读取失败返回 `ok:false` 和具体原因，不再静默返回空列表；`dtodo update` 的 `important` / `urgent` 与 add 一致换算成四象限。
4. **日期与过滤校验**：`dtodo list` 的 `status` / `quadrant` / `due` 过滤值、`memory list` / `search` 的 `since` / `until`、`limit` 都校验，写错返回错误；`until` 单独使用也算显式范围，不再被默认截断成 50 条。
5. **替换保留日期**：`memory replace` 保留条目原有日期/时间戳，改写旧条目不会被盖上当天日期；`daily` 轨的 `replace` / `remove` / `archive` 会跨天查找历史文件。
6. **待确认队列健壮性**：`SUGGESTIONS.jsonl` 中解析失败的行挪到 `SUGGESTIONS.corrupt.log`（去重，不重复追加），单行坏数据不再让整个队列不可用。
7. **归档为单锁原子操作**：归档写入与源文件删除一起完成或一起失败；归档条目去重；手工改过的归档文件同样拒绝整文件重写。
8. **快照容错**：`composeSnapshot` 存储失败时静默返回空串，不影响系统提示组装。
9. **工具输出收敛**：写入类操作不再把整条轨的条目回显（原实现每次写入把 100 KB 的项目日志整份返回），只返回条数。
10. **搜索与展开**：`search` 的日期范围也作用于归档条目；`memory expand target=daily` 跨所有每日文件读取；`total` 改为按过滤条件命中的条数。
11. **日志总结队列有上限**：上限 40 条，超出丢弃最旧的待处理项。

## v0.3.0 更新内容

### 修复（按市场审核意见）

1. **记忆审查严格隔离**：待确认队列条目带来源项目（`projectDir` / `base` / `workspace`），设置页新增项目选择器；浏览、队列、统计与写回全部跟随所选项目，不再跨项目错写。
2. **审查结果必须由用户确认**：`memory_review` 的 `approve` / `archive` / `reject` 在工具侧一律拒绝（设置页点击按钮才带确认标记），模型不能自行采纳队列条目。
3. **稳定标识 + 串行化**：队列与记忆删除改用条目 id / 原文精确匹配，不再依赖列表序号；队列读改写与待办写入统一在同一把目录锁内完成。
4. **待办校验统一**：`dtodo` 的 add 与 update 走同一套校验（空内容、提示注入措辞、单独成行的 `§` 都拒绝）；快照里的待办小节标明为用户输入数据。
5. **每日待办按指定日期执行**：`done` / `update` / `remove` / `add` 均支持 `date`，日期必须是 `YYYY-MM-DD` 且文件限定在 `daily/` 内。
6. **自动日志总结不丢任务不重复**：两轨写入分别检查结果，失败留在队列可重试；已成功写入的轨记到 `writtenTracks`，重试不会重复追加。
7. **搜索覆盖历史每日日志**：`memory action=search` 默认扫描 `daily/` 下所有日期文件。
8. **待办开关生效**：设置页关闭「启用待办」后 `dtodo` 工具拒绝执行并给出提示，文案同步为「开启时允许 AI 使用 dtodo 工具，并在快照列出到期待办」。

## v0.2.0 更新内容

### 新增

1. **跨轨搜索**：`memory action=search filter=关键词`，同时扫五轨与三份归档。
2. **到期待办进快照**：系统提示新增“需要关注的待办”小节（逾期 / 今日到期 / 当前项目未完成）。
3. **记忆浏览与编辑页**：设置页可逐轨查看条目并删除（五轨 + 三份归档）。
4. **自动日志总结**：回复落盘 → 入队 → 60 秒时钟模型总结 → 写入项目日志与每日日志，失败可重试。
5. **插件图标**：新增 `resources/logo.svg`（记忆云 + 新生芽 + `§` 徽章）。

### 修复

1. **工作区绑定**：从提示 hook 的 `metadata.workspacePath` / `outputPath` 取路径（原先取空，所有会话都落 `_local`）。

## 已知边界（没做的功能）

原插件其余部分暂未移植，本插件**不提供**：

- 记忆同步（git 分支共享）
- 技能管理（Operit2 自带 Skill 体系）
- 书签、从任意轮分支、上下文占用提醒
- 多会话协作房间、会话广播、外部 AI 派单
- 会话评审（Advisor）、无限画布、IM 渠道通知

## 构建与测试

```bash
cd plugins/packages/external/com.operit.memory_evolve
tsc -p tsconfig.json          # 产物 → dist/
node tests/core.test.js       # 存储/待办/快照断言
node tests/runtime.test.js    # 搜索/浏览/删除断言
cd ../../../.. && python3 build_toolpkg.py   # 打包并校验文档版本一致
```

`.toolpkg` 内 `manifest.json` 与 `dist/main.js` 必须在 **zip 根目录**。

## 版本号规则

三处必须完全一致：

| 位置 | 形式 |
| --- | --- |
| `manifest.json` → `version` | `1.0.4` |
| git tag | `v1.0.4` |
| Release 附件名 | `com.operit.memory_evolve-1.0.4.toolpkg` |

自查：

```bash
grep -m1 '"version"' plugins/packages/external/com.operit.memory_evolve/manifest.json
git tag --list | sort -V | tail -1
ls artifacts/*.toolpkg
```

## 插件列表

| 插件 | ID | 版本 | 说明 |
| --- | --- | --- | --- |
| [记忆进化](plugins/packages/external/com.operit.memory_evolve/README.md) | `com.operit.memory_evolve` | 1.0.4 | 五轨长期记忆、四轨待办与记忆审查队列 |

## 反馈

欢迎在 [Issue](https://github.com/nawu964-dotcom/operit2-memory-evolve/issues) 里提建议、报问题，或者在插件市场留言，我会看。

## 许可证

MIT
