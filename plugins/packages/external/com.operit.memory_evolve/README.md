# 记忆进化（Memory Evolve）v1.0.4

移植自 [dsh-memory-evolve](https://github.com/csyangwen/dsh-memory-evolve) 的一期功能，运行在 Operit2 的 ToolPkg 公共接口之上（API 2.0.1）。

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
| `memory` | 五轨记忆读写：`add / replace / remove / archive / list / expand` |
| `dtodo` | 四轨待办：`list / add / done / update / remove` |
| `memory_review` | 待确认队列：`list / approve / archive / reject / done` |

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
- `daily` 轨的 `replace` / `remove` / `archive` 会跨天查找目标条目，能改到历史日期文件，而不只是今天。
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
- `memory archive` 改为单锁原子操作（归档写入与源文件删除一起完成或一起失败），归档条目去重。
- 清理无引用的导出与未注册的 IPC 名称（`isWithin`、`stripEntrySummary`、`resolveQuadrant`、`IPC.stats`）。
- 版本号改为 1.0.3。

## 1.0.4 修复

- 归档轨也走规范格式检查：手工改过的归档文件不再被整文件重写（避免两条归档被合并成一条）。
- `memory list` 的归档日期过滤改为按 `[YYYY-MM-DD]` 前缀比较，没有日期前缀的条目保留；和五轨查询规则一致。
- `limit` 必须是正整数，`limit="abc"` / `limit=0` 直接报错，不再被当成“不限量”。
- `memory expand target=daily` 会跨所有每日文件读取（原来只读今天，永远返回 0 条）。
- 写入类操作（add / replace / remove / archive）不再把整条轨的条目回显到工具结果里：原实现每次写入都把 100 KB 的项目日志整份返回，改成只返回条数。
- `empty filter` 不再关闭日志轨的默认 50 条上限（只有非空 filter 才算显式查询）。
- 日志总结队列上限 40 条，超出丢弃最旧的待处理项（原来无上限，每轮 AI 回复都入队，60 秒才消化一条）。
- 版本号改为 1.0.4。


## 本版本未包含（原插件其余部分）

Git 分支感知与记忆同步、Web 服务端 API 与十几个 Tab 页面、Advisor 会话评审、书签/分支、无限画布、COI 外部 AI 调度、IM 渠道通知。

## 开发

```bash
npm run build   # tsc → dist/
node tests/core.test.js   # 核心存储/待办/快照的本地断言检查
```
