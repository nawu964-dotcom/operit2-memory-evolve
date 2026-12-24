# 更新日志

版本号与 `plugins/packages/external/com.operit.memory_evolve/manifest.json` 的 `version` 保持一致。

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
