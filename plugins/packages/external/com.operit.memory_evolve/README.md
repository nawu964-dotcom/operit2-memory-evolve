# 记忆进化（Memory Evolve）v1.0.9

移植自 [dsh-memory-evolve](https://github.com/csyangwen/dsh-memory-evolve) 的一期功能，运行在 Operit2 的 ToolPkg 公共接口之上（API 2.0.1）。

## 功能

- **五轨长期记忆**：`user` 用户档案、`memory` 全局事实、`key` 项目关键记忆、`project` 项目日志、`daily` 每日日志。
  条目以 `§` 分隔，自动加盖日期戳；写入带提示注入扫描；`replace`/`remove` 要求唯一子串匹配，并对手工编辑过的文件拒绝整文件重写。
- **跨轨搜索**：`memory action=search filter=关键词` 一次扫描五个轨和三份归档，返回命中轨与条目。
- **系统提示快照注入**：`user` / `memory` / `key` 通过 `registerSystemPromptComposeHook` 注入；还会列出“需要关注的待办”（逾期 / 今日到期 / 当前项目未完成 / `life`、`work` 中重要与重要不紧急（q1/q2）的未完成项 / 当天 `daily` 待办，还没有到截止日或没有截止日期的也会被带上），`project` 与 `daily` 日志不注入（避免每轮破坏提示缓存），由 AI 用 `memory` 工具按需查询。
- **待办（dtodo）**：四轨 `life` / `work` / `project` / `daily`，支持四象限、截止日期、状态与分类；默认列表只给需要关注的条目。
- **自动日志总结**：AI 回复落盘后入队，60 秒宿主时钟用 `Tools.Chat.call({functionType:"MEMORY"})` 生成一句进展，追加到项目日志与每日日志；队列持久化，失败可在设置页重试。
- **记忆审查队列**：AI 写入 `key` 轨时先进入 `SUGGESTIONS.jsonl` 待确认队列，**只有用户**在设置页点击采纳 / 归档 / 拒绝才生效；`memory_review` 工具只能查看本会话项目的队列（list）或把本会话审查计数归零（done）。
- **简易设置页**：开关（快照注入 / 记忆审查 / 待办 / 自动日志总结，含日志总结队列与重试）、各轨条目数、记忆内容浏览与逐条删除（五轨 + 三份归档）、待确认队列浏览与操作。

## 工具

| 工具 | 说明 |
| --- | --- |
| `memory` | 五轨记忆读写：`add / replace / remove / archive / list / expand` |
| `dtodo` | 四轨待办：`list / add / done / update / remove` |
| `memory_review` | 待确认队列：`list` / `done`（采纳 / 归档 / 拒绝仅限设置页由用户点击） |

## 数据位置

`ToolPkg.getSpaceDataDir()/memory_evolve/`

```
MEMORY.md / USER.md / MEMORY-archive.md / USER-archive.md
daily/YYYY-MM-DD.md           每日日志
projects/<hash>/KEY.md        项目关键记忆（注入）
projects/<hash>/MEMORY.md     项目日志（不注入）
projects/<hash>TODOS.md       项目待办
TODOS-life.md / TODOS-work.md
SUGGESTIONS.jsonl             待确认队列
```

工作区由 `registerPromptFinalizeHook` 在每次发送前记录到设置里；没有工作区的会话共用 `projects/_local/`。

## 1.0.1 修复

- 待办元数据（`quadrant` / `due` / `status` / `cat`）在 add 与 update 时校验，非法值直接拒绝，不再能通过 `due="2026-12-30] [status: done"` 之类的输入往 tag 行注入字段或静默丢失完成状态。
- 没有 `[id: …]` 的手写待办不再被按 `null` id 去重合并；没有时间头的手写块原样保留，不被重写删除。
- `SUGGESTIONS.jsonl` 中无法解析的行会挪到 `SUGGESTIONS.corrupt.log`，单行坏数据不再让整个待确认队列不可用。
- `dtodo` 的非法 `target` 与给非 `daily` 轨传 `date` 时返回明确错误。
- 版本号改为 1.0.1。

## 1.0.2 修复

- 待办列表读取失败不再被静默吞成空列表：`dtodo list` 返回 `ok:false` 和具体原因。
- `memory replace` 保留条目原有的日期/时间戳（以及 `[git …]` 标记），改写旧条目不会被重新盖成当天。
- `daily` 轨的 `replace` / `remove` 会跨天查找目标条目，能改到历史日期文件，而不只是今天（归档仅支持 memory / user / key 三轨，daily 不支持归档）。
- `dtodo update` 的 `important` / `urgent` 与 `add` 一样换算成四象限，不再被丢弃。
- `dtodo list` 校验 `status` / `quadrant` / `due` 过滤值，拼错返回错误；`target=all` 传 `date` 也按“只适用于 daily”报错。
- `SUGGESTIONS.corrupt.log` 不再在每次读取队列时重复追加同样的坏行。
- 版本号改为 1.0.2。

## 1.0.3 修复

- `memory list` 的 `until` 单独使用也算显式日期范围，日志轨不再被默认截断成最近 50 条；带 `filter` 时也不再显示默认截断的提示。
- `memory list` / `search` 校验 `since` / `until`：必须是合法 `YYYY-MM-DD`，且起始不晚于结束，否则返回错误。
- `memory list` 的 `total` 改为按过滤条件命中的条数（另给 `all` 表示整轨条数），提示语改为「命中 N 条（总 M 条），返回 K 条」。
- `search` 的 `since` / `until` 也作用于归档条目（按条目的 `[YYYY-MM-DD]` 前缀比较）。
- `composeSnapshot` 存储失败时静默返回空串；`onMemorySnapshot` 再加一层兜底，快照出错不影响系统提示组装。
- `dtodo list target=daily` 默认只读当天的提示文案改成「每日日志默认只读今天；查历史日期请加 since/until」。
- `memory archive` 改为单锁内先写归档再删源文件的可重试流程：两次文件写入无法真正原子，若删除源文件失败会提示「归档已写入、删除失败，请重试」，重跑同一命令会检测到归档中已有该条并只删除源文件，结果收敛；归档条目去重。
- 清理无引用的导出与未注册的 IPC 名称（`isWithin`、`stripEntrySummary`、`resolveQuadrant`、`IPC.stats`）。
- 版本号改为 1.0.3。

## 1.0.4 修复

- 归档轨也走规范格式检查：手工改过的归档文件不再被整文件重写（避免两条归档被合并成一条）。
- `memory list` 的归档日期过滤改为按 `[YYYY-MM-DD]` 前缀比较，没有日期前缀的条目保留；和五轨查询规则一致。
- `limit` 必须是正整数，`limit="abc"` / `limit=0` 直接报错，不再被当成“不限量”。
- `memory expand target=daily` 会跨所有每日文件读取（原来只读今天，永远返回 0 条）。
- 写入类操作（add / replace / remove / archive）不再把整条轨的条目回显到工具结果里：原实现每次写入都把 100 KB 的项目日志整份返回，改成只返回条数。
- 空的 `filter` 不再算作显式查询（只有非空 filter 才取消日志轨默认 50 条上限）。
- 日志总结队列上限 40 条，超出丢弃最旧的待处理项（原来无上限，每轮 AI 回复都入队，60 秒才消化一条）。
- 版本号改为 1.0.4。


## 1.0.5 修复（第二轮市场审核）

- **审查结果只由用户在设置页执行**：`memory_review` 工具通道只保留 `list` / `done`，工具侧传入任何参数都无法触发采纳 / 归档 / 拒绝（工具侧不再接受任何确认字段）；设置页走独立的 `memory_evolve.reviewUi` 通道，并携带页面显示时的项目标识，后端核对后才处理。
- **工具调用缺少会话 ID 时拒绝读取队列**：`memory_review list` 无会话 ID 直接报错，不再退回设置页选中的项目。
- **入队回执只报当前项目条数**，不再返回整个空间的建议总数。
- **有建议但尚无磁盘目录的项目也能在设置页选到**：项目选择器 = 磁盘目录 + 共享 `_local` + 队列中出现的项目；旧队列中没有来源项目的条目归入「未归属」分组（不再默认归到 `_local`），用户可在设置页点「归属到 项目」或直接拒绝。
- **坏行备份失败时不丢原行**：`SUGGESTIONS.jsonl` 重写前先把无法解析的行写进 `SUGGESTIONS.corrupt.log`，备份失败则原样保留在队列文件中。
- **总结队列上限只淘汰待处理任务**：40 条上限不再淘汰失败项与正在处理的任务；失败按任务 ID 记录，不会标到别的待处理任务上；内容校验失败的任务会丢弃缓存的总结，设置页重试时重新生成有效总结。
- **归档流程可恢复**：单锁内先写归档再删源文件，删除失败时明确提示部分完成状态与重试方式；重跑同一命令收敛（不重复归档）。
- 设置页删除请求也携带页面项目标识，后端核对不一致会拒绝。
- 版本号改为 1.0.5。

## 1.0.6 修复（第三轮市场审核）

- **设置页队列请求结构统一**：`settings.ui.ts` 发给 `memory_evolve.reviewUi` 的参数改为顶层字段（`action` / `project` / `ids` / `entryProject` / `target`），与 `runtime.ts` 处理器读取的结构一致；并用真实 IPC 负载验证了列出、采纳、归档、拒绝、归属全流程。
- **项目校验补齐**：队列采纳 / 归档 / 拒绝必须带条目加载时所在的项目标识 `entryProject`，缺失或不匹配一律拒绝；归属操作校验来源必须是「未归属」（页面项目与条目标识都要匹配）且目标必须是真实项目（不能归到「未归属」）；记忆浏览删除也必须带条目加载时的项目标识，缺失或不匹配即拒绝。
- **入队回执只报本次结果**，不再返回任何队列计数（缺会话 ID 时归入「未归属」分组）。
- **坏行备份失败时保留原始行文本**：不再对坏行做 `trim()`，`read()` / `write()` 均按原样保留，写入侧兼容前后空格。
- **日志总结重试不丢原对话**：生成总结时同时保留原对话片段，仅在任务完全完成后才清空；缺少片段的任务直接给出明确错误，不会把空片段交给模型。
- **日志总结写入按任务 ID 去重**：每条日志带 `[job:任务ID]` 稳定标记，写入前检查目标轨是否已有该标记，中断重试不会因日期戳变化而重复追加；重试后的任务标记为 `retained`，完成前不会被队列上限淘汰。
- **文案修正**：设置页与 README 中「到期待办」改为「需要关注的待办」并写明其范围。
- 版本号改为 1.0.6。

## 1.0.7 重新发布

- 代码与 1.0.6 相同，仅版本号提升到 1.0.7，重新打包并上传仓库（用于市场重新提交）。
- 版本号改为 1.0.7。

## 1.0.9 待审版本

- **daily 轨固定写入文件**：`SummaryJobBinding` 增加 `dailyFile`，入队时按任务时间戳固定为 `YYYY-MM-DD.md`；`runSummaryJob()` 的 marker 检查与写入都走该固定文件（`Binding.dailyFile` 仅对后台总结任务设置，`MemoryStore.locate("daily")` 优先用它；普通工具调用不设，仍用当天文件）。跨日重试不再重复写入，也不会改写到今天的新文件。
- 旧任务（无 `dailyFile`）按 `job.timestamp` 的本地日期推算文件，不再回退到「今天」；`timestamp` 非法则报错拒绝。
- `tests/runtime.test.js` 增加三条断言：昨日文件已有 marker 时不写今日文件、同日重试只留一条、无 `dailyFile` 旧任务按 timestamp 推算写入昨日文件。

## 1.0.8 待审版本

- **快照注入改用当轮工作区**：`onMemorySnapshot` 把 hook payload 的 `workspacePath` 传给 `composeSnapshot`，切换工作区后的第一轮注入即使用新项目，不再用上一轮 finalize 才写入的缓存绑定；同时把该绑定提前写回 `settings.bindings[chatId]`（写失败不阻断快照）。无 `workspacePath` 时仍回退到缓存绑定。
- **自动总结任务固定写入项目**：`SummaryJob` 入队时记录 `binding { base, workspace, projectDir }`，`runSummaryJob()` 不再调用 `bindingFor(chatId)`，重试始终写入入队时的原项目原文件；缺少绑定的旧任务直接报错「任务缺少项目绑定，无法安全写入，请删除该任务」，不会落到当前会话绑定。
- **设置页删除列表 / 队列均使用列表加载时的项目**：页面状态保存 `trackProject` / `itemsProject`，删除与采纳 / 归档 / 拒绝 / 归属都发送列表加载时的项目；项目切换时清空旧列表与旧队列（`src/pageState.ts` 纯函数规则）。
- **回执反映实际结果**：队列拒绝 / 采纳 / 归档若全部条目因项目不一致、来源不明、写入失败或未找到而未处理，返回 `ok:false` 并说明原因；部分处理时 `ok:true` 并报告「已处理 N 条，跳过 M 条」。
- **失败总结任务可清理**：设置页对每个失败任务显示「删除该失败任务」，新增 IPC `memory_evolve.settings { action: "deleteJobs", ids }` → `deleteFailedSummaryJobs()`，只删除 `error` 非空的任务，不影响 pending / retained；`runSummaryJob()` 的缺少片段提示改为「可在设置页删除该失败任务」。
- **reviewUi 来源隔离**：`reviewUiAction(args, meta)` 校验 `meta.callerContextKey` 前缀 `toolpkg_compose_dsl:com.operit.memory_evolve`，非设置页 UI 上下文（main / sandbox / 无 meta）一律拒绝。
- 新增 `tests/ipc.test.js`：用模拟宿主 `ToolPkg.ipc.on/call` 走完整 IPC 流程验证设置页通道（list / approve / archive / reject / assign / browse 删除 / settings save / retry / deleteJobs / snapshot）。
- 版本号改为 1.0.8。

## 本版本未包含（原插件其余部分）

Git 分支感知与记忆同步、Web 服务端 API 与十几个 Tab 页面、Advisor 会话评审、书签/分支、无限画布、COI 外部 AI 调度、IM 渠道通知。

## 开发

```bash
npm run build   # tsc → dist/
node tests/core.test.js   # 核心存储/待办/快照的本地断言检查
```
