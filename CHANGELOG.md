# 更新日志

版本号与 `plugins/packages/external/com.operit.memory_evolve/manifest.json` 的 `version` 保持一致。

## 1.0.9 — 2026-12-26

### 修复（审核意见 1 剩余部分：daily 轨跨日重试重复写入）

- 自动日志总结任务入队时固定 daily 文件名（`SummaryJobBinding.dailyFile` = 任务时间戳当日 `YYYY-MM-DD.md`）；`runSummaryJob()` 的 marker 检查与写入都只针对该文件，跨日重试不再重复写入、也不改写到当天文件。
- 旧任务（无 `dailyFile`）按 `job.timestamp` 的本地日期推算目标文件，不回退到当天；`timestamp` 非法时拒绝执行。
- `tests/runtime.test.js` 增加跨日重试、同日重试、无 dailyFile 旧任务三条断言。

## 1.0.8 — 2026-12-26

### 修复（跨工作区记忆隔离 + 第四轮市场审核意见）

- 切换工作区后第一轮快照即使用新项目：`onMemorySnapshot` 传 `workspacePath`，`composeSnapshot` 优先用它解析并提前写回绑定。
- 自动日志总结任务在入队时固定项目绑定，重试仍写原项目；无绑定旧任务拒绝写入当前绑定。
- 设置页记忆删除 / 队列操作发送列表加载时的项目，切项目清空旧列表与旧队列。
- 队列回执按实际结果返回（全部未处理时 `ok:false`，部分处理时报告已处理与跳过数量）。
- 设置页可逐个删除失败总结任务（新增 `settings { action: "deleteJobs" }`），只删 `error` 非空的任务。
- `reviewUi` 只接受本包 Compose DSL UI 上下文调用（校验 `meta.callerContextKey`）。
- 新增 `tests/ipc.test.js`：模拟宿主走完整 IPC 流程验证设置页通道。

## 1.0.7 — 2026-12-25

### 重新发布

- 代码与 1.0.6 相同，仅版本号提升到 1.0.7，重新打包并上传仓库（用于市场重新提交）。

## 1.0.6 — 2026-12-25

### 修复（第三轮市场审核意见）

- 设置页队列请求结构与处理器统一（顶层 `action` / `project` / `ids` / `entryProject` / `target`）；真实 IPC 负载验证列出与处理流程。
- 项目校验补齐：采纳 / 归档 / 拒绝必须带条目加载时的项目标识，缺失或不匹配拒绝；归属校验来源必须为「未归属」且目标为真实项目；记忆删除同样要求条目加载时的项目标识。
- 入队回执只报本次结果；坏行备份失败时保留原始行文本（不 trim）。
- 日志总结：生成时保留原对话片段直至任务完成；缺片段给明确错误；日志带 `[job:任务ID]` 标记按任务去重；重试任务 `retained` 不被队列上限淘汰。
- 文案：「到期待办」改为「需要关注的待办」并写明范围。

## 1.0.5 — 2026-12-25

### 修复（第二轮市场审核意见）

- 记忆审查只由用户在设置页执行：`memory_review` 工具只保留 `list` / `done`，移除了 `userConfirmed` 字段；设置页走独立通道 `memory_evolve.reviewUi` 并携带页面项目标识，后端核对；工具无会话 ID 时拒绝读队列；入队回执只报本项目条数。
- 设置页项目选择器包含「有建议但尚无目录」的项目、共享 `_local` 与「未归属」分组；来源不明的旧建议不再默认归 `_local`，可由用户确认归属或拒绝；坏行备份失败时保留原行。
- 总结队列 40 条上限只淘汰待处理任务，失败/运行中任务保留；失败按任务 ID 记录；内容校验失败的任务丢弃缓存，重试时重新生成。
- 归档流程可恢复：先写归档再删源文件，删除失败时明确提示部分完成与重试方式；重跑收敛不重复。
- README 修正 daily 轨不支持归档、空 filter 默认上限的表述。
- 市场详情补充数据流说明（本地存储 / 模型处理 / 关闭自动总结与快照注入）。

## 1.0.4 — 2026-12-25

### 修复（自查 bug：1.0.2 ~ 1.0.4 续）

- 归档轨也走规范格式检查：手工改过的归档文件不再被整文件重写（避免两条归档被合并成一条）。
- `memory list` 的归档日期过滤改为按 `[YYYY-MM-DD]` 前缀比较，无日期前缀的条目保留。
- `limit` 必须是正整数（`limit="abc"` / `limit=0` 报错），不再被当成“不限量”。
- `memory expand target=daily` 跨所有每日文件读取（原只读今天，永远返回 0 条）。
- 写入类操作不再把整条轨的条目回显到工具结果（原每次写入把 100 KB 项目日志整份返回），只返回条数。
- 空字符串 `filter` 不再关闭日志轨默认 50 条上限。
- 日志总结队列上限 40 条，超出丢弃最旧的待处理项。
- 验证：`tsc` 0 错误；`tests/core.test.js`、`tests/runtime.test.js` 全过；真机 1.0.4 安装后 `memory list limit=0` 返回错误。

## 1.0.3 — 2026-12-25

### 修复（自查 bug：1.0.2 续）

- `memory list` 的 `until` 单独使用也算显式日期范围，日志轨不再被默认截断成 50 条；带 `filter` 时不再显示默认截断尾注。
- `memory list` / `search` 校验 `since` / `until`（合法 `YYYY-MM-DD`，且 `since <= until`）。
- `memory list` 的 `total` 改为过滤后命中条数（另给 `all` 表示整轨条数）。
- `search` 的日期范围也作用于归档条目。
- `composeSnapshot` 存储失败时静默返回空串；`onMemorySnapshot` 加兜底，快照出错不影响系统提示组装。
- `dtodo list target=daily` 默认只读当天的提示文案更正。
- `memory archive` 改为单锁内先写归档再删源文件的可重试流程：删除源文件失败会提示部分完成与重试方式，重跑收敛不重复；归档条目去重。
- 清理无引用导出与未注册 IPC（`isWithin`、`stripEntrySummary`、`resolveQuadrant`、`IPC.stats`）。

## 1.0.2 — 2026-12-25

### 修复（自查 bug：1.0.1 续）

- 待办列表读取失败不再静默吞成空列表，返回 `ok:false` 与原因。
- `memory replace` 保留条目原有日期/时间戳，不再把旧条目改成当天。
- `daily` 轨的 `replace` / `remove` 跨天查找历史文件（归档仅支持 memory / user / key 三轨）。
- `dtodo update` 的 `important` / `urgent` 与 `add` 一致换算四象限。
- `dtodo list` 校验 `status` / `quadrant` / `due` 过滤值；`target=all` 传 `date` 报错。
- `SUGGESTIONS.corrupt.log` 不再重复追加同样的坏行。

## 1.0.1 — 2026-12-25

### 修复（代码自查）

- 待办元数据（`quadrant` / `due` / `status` / `cat`）在 add 与 update 时校验，非法值拒绝，堵住 tag 注入与状态静默丢失。
- 无 `[id: …]` 的手写待办不再按 `null` id 去重合并；无时间头的手写块原样保留。
- `SUGGESTIONS.jsonl` 中解析失败的行挪到 `SUGGESTIONS.corrupt.log`，单行坏数据不再让队列不可用。
- `dtodo` 非法 `target` 与给非 `daily` 轨传 `date` 时返回明确错误。

## 0.3.0 — 2026-12-24

### 修复（市场审核意见）

- 审查队列条目携带来源项目（`projectDir` / `base` / `workspace`）；设置页新增项目选择器，浏览、队列、写回都按项目隔离。
- `memory_review` 的 `approve` / `archive` / `reject` 仅限设置页用户确认（工具侧无确认标记即拒绝）。
- 队列与记忆删除改用条目 id / 原文精确匹配；队列与待办写入统一在目录锁内完成。
- `dtodo` add 与 update 统一校验（空内容、提示注入措辞、单独成行的 `§`）。
- `dtodo` 的 `done` / `update` / `remove` / `add` 支持 `date`（YYYY-MM-DD，限定 `daily/` 内）。
- 自动日志总结分别检查两轨写入结果，`writtenTracks` 记录已写轨，重试不重复追加。
- `memory action=search` 默认扫描所有每日日志文件。
- 关闭待办开关后 `dtodo` 真正被禁用，设置页文案同步修正。

### 验证

- `tsc` 0 错误；`tests/core.test.js` 与新增断言 `tests/runtime.test.js` 全过。
- 真机 0.3.0 安装后实测：搜索命中历史 daily 文件；`memory add key` 入队、`memory_review list` 返回 id、`memory_review approve` 被拒。

## 0.2.0 — 2026-12-24

### 新增

- 跨轨搜索：`memory action=search filter=关键词`，同时扫描五个记忆轨与三份归档。
- 到期待办进系统提示快照（逾期 / 今日到期 / 当前项目未完成，带 due 与 id）。
- 记忆浏览与编辑页：设置页逐轨列出条目并整条精确删除（五轨 + 三份归档）。
- 自动日志总结：AI 回复落盘后入队，60 秒宿主时钟用 `Tools.Chat.call({functionType:"MEMORY"})` 生成进展记录，追加到 `project` 与 `daily`；队列持久化，失败可在设置页重试。
- 插件图标：`resources/logo.svg`（记忆云 + 新生芽 + `§` 徽章），manifest 增加 `logo` 与 `resources`。
- 设置页第 4 个开关「自动日志总结」与日志总结队列状态、失败重试按钮。

### 修复

- 工作区绑定：从提示 hook 的 `metadata.workspacePath` / `outputPath` 取路径，此前恒为空导致所有会话落到共享的 `projects/_local/`。

### 已验证

- `tsc` 0 错误；`node tests/core.test.js`、`node tests/runtime.test.js` 全过。
- 真机：`package show` 确认容器与子包启用、3 个工具可用；`memory` 搜索 / `dtodo` / `memory_review` 实际执行通过。

## 0.1.0 — 2026-12-24

首个版本（一期移植）：五轨长期记忆（`user` / `memory` / `key` / `project` / `daily`）、记忆快照注入系统提示、四轨待办 `dtodo`、`key` 轨待确认队列与 `memory_review` 队列工具、简易设置页、插件数据落在 `ToolPkg.getSpaceDataDir()/memory_evolve/`。
