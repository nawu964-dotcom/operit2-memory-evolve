# 记忆进化 · Memory Evolve

**让 Operit2 里的 AI 记住你、管住待办，还能自己把进展写成日志。**

五轨长期记忆（用户档案 / 全局记忆 / 项目关键记忆 / 项目日志 / 每日日志）+ 四轨待办 + 记忆审查确认队列，带一个简易设置页。

> Operit2 插件 · `com.operit.memory_evolve` · ToolPkg API 2.0.1 · MIT

移植自 [dsh-memory-evolve](https://github.com/csyangwen/dsh-memory-evolve) 的一期功能（DeepSeek Harness 版）。

---

## 下载

- **最新版 [v1.0.7](https://github.com/nawu964-dotcom/operit2-memory-evolve/releases/download/v1.0.9/com.operit.memory_evolve-1.0.9.toolpkg)** — `com.operit.memory_evolve-1.0.9.toolpkg`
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
- **系统提示快照注入**：`user` / `memory` / `key` 自动注入系统提示；同时列出“需要关注的待办”：逾期、今日到期、当前项目未完成的待办，`life` / `work` 中重要（q1）与重要不紧急（q2）的未完成项，以及当天 `daily` 未完成项——未到截止日或没有截止日期的也会被带上。`project` 与 `daily` 日志不注入，避免每轮改动破坏提示缓存。
- **四轨待办（dtodo）**：`life` / `work` / `project` / `daily`，四象限、截止日期、状态、分类；默认列表只给需要关注的那几条。
- **自动日志总结**：AI 回复落盘后入队，60 秒宿主时钟让模型生成一句进展，追加到项目日志与每日日志；队列持久化，失败可在设置页重试。
- **记忆审查队列**：AI 写 `key` 轨先进待确认队列（`SUGGESTIONS.jsonl`），你在设置页采纳 / 归档 / 拒绝才真正写入。
- **简易设置页**：开关（快照注入 / 记忆审查 / 待办 / 自动日志总结）、各轨条目数、记忆内容浏览与逐条删除、待确认队列操作。

## 工具

| 工具 | 说明 |
| --- | --- |
| `memory` | 五轨记忆读写：`add / replace / remove / archive / list / expand / search` |
| `dtodo` | 四轨待办：`list / add / done / update / remove` |
| `memory_review` | 待确认队列：`list` / `done`（采纳 / 归档 / 拒绝仅限用户在设置页点击） |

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

## v1.0.9 更新内容

### 修复（审核意见 1 剩余部分：daily 轨跨日重试重复写入）

1. `SummaryJobBinding` 增加 `dailyFile`：自动日志总结任务入队时按任务时间戳固定每日文件名（`YYYY-MM-DD.md`），重试永远检查并写入这一个文件。
2. `runSummaryJob()` 的 daily 轨 marker 检查与写入都走固定文件（`Binding.dailyFile` 仅后台总结任务设置；普通 `memory` 工具调用不设，daily 轨仍默认当天文件）。
3. 旧任务（无 `dailyFile`）按 `job.timestamp` 的本地日期推算目标文件，不再回退到当天文件；`timestamp` 非法时拒绝执行。
4. `tests/runtime.test.js` 增加三条断言：昨日文件已有 marker 时不写今日文件、同日重试只留一条、无 `dailyFile` 旧任务按 timestamp 写入昨日文件。

## v1.0.8 更新内容

### 修复（跨工作区记忆隔离 + 第四轮市场审核意见）

1. 切换工作区后第一轮快照即用新项目：`onMemorySnapshot` 把当轮 `workspacePath` 传给快照，`composeSnapshot` 优先用它解析绑定并提前写回 `settings.bindings[chatId]`，不再用上一轮 finalize 才写入的缓存绑定。
2. 自动日志总结固定写入入队时的项目：`SummaryJob` 入队时记录 `binding { base, workspace, projectDir }`，`runSummaryJob()` 不再按当前会话绑定解析；换工作区后重试仍写原项目原文件；缺少绑定的旧任务报错但不落当前绑定。
3. 设置页记忆删除与队列操作都发送列表加载时的项目（`trackProject` / `itemsProject`），项目切换时清空旧列表与旧队列（`src/pageState.ts` 纯函数规则）。
4. 队列回执反映实际结果：全部条目因项目不一致 / 来源不明 / 写入失败 / 未找到而未处理时返回 `ok:false`；部分处理时报告「已处理 N 条，跳过 M 条」。
5. 设置页每个失败总结任务提供「删除该失败任务」（新增 IPC `memory_evolve.settings { action: "deleteJobs", ids }`），只删 `error` 非空的任务，不影响 pending / retained。
6. `reviewUi` 入口增加来源校验：`meta.callerContextKey` 必须是本包 Compose DSL UI 上下文，工具 / sandbox / 主运行时调用一律拒绝。
7. 新增 `tests/ipc.test.js`：模拟宿主 `ToolPkg.ipc.on/call` 走完整 IPC 流程验证设置页通道（list / approve / archive / reject / assign / browse 删除 / settings save / retry / deleteJobs / snapshot）。

## v1.0.7 更新内容

### 重新发布

- 代码与 1.0.6 相同，仅版本号提升到 1.0.7，重新打包并上传仓库（用于市场重新提交）。

## v1.0.6 更新内容

### 修复（第三轮市场审核意见）

1. 设置页队列请求结构统一：`settings.ui.ts` 发 `memory_evolve.reviewUi` 的参数改为顶层字段（`action` / `project` / `ids` / `entryProject` / `target`），与 `runtime.ts` 处理器一致；已用真实 IPC 负载验证列出、采纳、归档、拒绝、归属全流程。
2. 项目校验补齐：队列采纳 / 归档 / 拒绝必须带条目加载时的项目标识 `entryProject`，缺失或不匹配一律拒绝；归属操作校验来源必须是「未归属」（页面项目与条目标识都匹配）且目标是真实项目；记忆浏览删除同样必须带条目加载时的项目标识。
3. 入队回执只报本次结果，不再返回任何队列计数。
4. 坏行备份失败时保留原始行文本（不再 `trim()`）。
5. 日志总结重试不丢原对话：生成总结时保留原对话片段，仅在任务完成后清空；缺片段的任务给出明确错误。
6. 日志总结写入按任务 ID 去重：日志带 `[job:任务ID]` 稳定标记，中断重试不会因日期变化重复追加；重试后的任务标记 `retained`，完成前不会被队列上限淘汰。
7. 文案修正：「到期待办」改为「需要关注的待办」并写明范围。

## v1.0.5 更新内容

### 修复（第二轮市场审核）

1. **审查结果只由用户执行**：`memory_review` 工具只保留 `list` / `done`，工具侧任何参数都无法触发采纳 / 归档 / 拒绝；设置页走独立通道并携带页面显示的项目标识，后端核对后才处理；工具调用缺少会话 ID 时拒绝读取队列；入队回执只报当前项目条数。
2. **队列项目可见可管**：设置页项目选择器包含有建议但尚无磁盘目录的项目与共享 `_local`；旧队列中来源不明的建议归入「未归属」分组，用户可在设置页确认归属或拒绝；坏行备份失败时不丢原行。
3. **总结队列更稳**：40 条上限只淘汰待处理任务，不淘汰失败项与运行中任务；失败按任务 ID 记录；内容校验失败的任务会丢弃缓存，重试时重新生成。
4. **市场详情与数据流一致**：详情明确说明本地存储与模型处理各涉及哪些数据，以及如何关闭自动总结与快照注入。
5. **归档流程可恢复**：删除源文件失败时提示部分完成状态与重试方式，重跑收敛；README 修正 daily 轨不支持归档、空 filter 默认上限的说法。

## v1.0.4 更新内容

### 修复（1.0.1 ~ 1.0.4 自查 bug 与缺陷）

1. **待办元数据校验**：`quadrant` / `due` / `status` / `cat` 在 add 与 update 时校验，非法值直接拒绝；不再能通过 `due="2026-12-30] [status: done"` 之类的输入注入 tag 字段，也不会因一个错误状态把已完成条目打回 pending。
2. **手写待办保留**：没有 `[id: …]` 的手写待办不再被按 `null` id 去重合并；没有时间头的手写块原样保留。
3. **待办列表不再吞错**：读取失败返回 `ok:false` 和具体原因，不再静默返回空列表；`dtodo update` 的 `important` / `urgent` 与 add 一致换算成四象限。
4. **日期与过滤校验**：`dtodo list` 的 `status` / `quadrant` / `due` 过滤值、`memory list` / `search` 的 `since` / `until`、`limit` 都校验，写错返回错误；`until` 单独使用也算显式范围，不再被默认截断成 50 条。
5. **替换保留日期**：`memory replace` 保留条目原有日期/时间戳，改写旧条目不会被盖上当天日期；`daily` 轨的 `replace` / `remove` 会跨天查找历史文件（归档仅支持 memory / user / key 三轨）。
6. **待确认队列健壮性**：`SUGGESTIONS.jsonl` 中解析失败的行挪到 `SUGGESTIONS.corrupt.log`（去重，不重复追加），单行坏数据不再让整个队列不可用。
7. **归档可恢复**：单锁内先写归档再删源文件，删除失败时会提示部分完成状态与重试方式，重跑同一命令收敛不重复；归档条目去重；手工改过的归档文件同样拒绝整文件重写。
8. **快照容错**：`composeSnapshot` 存储失败时静默返回空串，不影响系统提示组装。
9. **工具输出收敛**：写入类操作不再把整条轨的条目回显（原实现每次写入把 100 KB 的项目日志整份返回），只返回条数。
10. **搜索与展开**：`search` 的日期范围也作用于归档条目；`memory expand target=daily` 跨所有每日文件读取；`total` 改为按过滤条件命中的条数。
11. **日志总结队列有上限**：上限 40 条，超出丢弃最旧的待处理项。

## v0.3.0 更新内容

### 修复（按市场审核意见）

1. **记忆审查严格隔离**：待确认队列条目带来源项目（`projectDir` / `base` / `workspace`），设置页新增项目选择器；浏览、队列、统计与写回全部跟随所选项目，不再跨项目错写。
2. **审查结果只由用户在设置页执行**：`memory_review` 工具只保留 `list` / `done`；采纳 / 归档 / 拒绝只能由用户在「记忆进化」设置页点击按钮，模型工具无法触发。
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

运行所需编译产物（`dist/`）已包含在包内。仓库的源码目录不含 `tsconfig.json`（打包时被排除），如需从源码重建，请把本机开发目录的 `tsconfig.json` 拷到 `plugins/packages/external/com.operit.memory_evolve/` 后再执行：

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
| `manifest.json` → `version` | `1.0.9` |
| git tag | `v1.0.9` |
| Release 附件名 | `com.operit.memory_evolve-1.0.9.toolpkg` |

自查：

```bash
grep -m1 '"version"' plugins/packages/external/com.operit.memory_evolve/manifest.json
git tag --list | sort -V | tail -1
ls artifacts/*.toolpkg
```

## 插件列表

| 插件 | ID | 版本 | 说明 |
| --- | --- | --- | --- |
| [记忆进化](plugins/packages/external/com.operit.memory_evolve/README.md) | `com.operit.memory_evolve` | 1.0.9 | 五轨长期记忆、四轨待办与记忆审查队列 |

## 反馈

欢迎在 [Issue](https://github.com/nawu964-dotcom/operit2-memory-evolve/issues) 里提建议、报问题，或者在插件市场留言，我会看。

## 许可证

MIT
