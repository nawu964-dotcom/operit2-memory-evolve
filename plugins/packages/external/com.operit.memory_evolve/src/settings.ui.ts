import type { ComposeDslContext, ComposeNode } from "../../types/compose-dsl";
import type { ReviewUiArgs } from "./runtime.js";
import { browseDeleteProject, queueActionProject } from "./pageState.js";

interface SettingsView {
  memoryEnabled: boolean;
  reviewEnabled: boolean;
  reviewInterval: number;
  todoEnabled: boolean;
  autoSummaryEnabled: boolean;
  pending: number;
  pendingSummary: number;
  summaryErrors: string[];
  failedJobs?: { id: string; error: string }[];
  counts: Record<string, number>;
  today: string;
  project: string;
  projects: string[];
}

interface SuggestionItem {
  id: string;
  target: string;
  content: string;
  reason: string;
  projectDir: string;
}

const UNASSIGNED = "__unassigned__";

const IPC_SETTINGS = "memory_evolve.settings";
const IPC_REVIEW_UI = "memory_evolve.reviewUi";
const IPC_BROWSE = "memory_evolve.browse";

const TRACKS: { key: string; label: string }[] = [
  { key: "memory", label: "全局记忆" },
  { key: "user", label: "用户档案" },
  { key: "key", label: "项目关键记忆" },
  { key: "project", label: "项目日志" },
  { key: "daily", label: "每日日志" },
];

/** Settings, memory browser (per selected project) and review queue page. */
export default function Settings(ctx: ComposeDslContext): ComposeNode {
  const { UI, Modifier: M } = ctx;
  const colors = ctx.MaterialTheme.colorScheme;
  const [memory, setMemory] = ctx.useState("memory-enabled", true);
  const [review, setReview] = ctx.useState("review-enabled", true);
  const [todo, setTodo] = ctx.useState("todo-enabled", true);
  const [autoSummary, setAutoSummary] = ctx.useState("auto-summary", true);
  const [view, setView] = ctx.useState<SettingsView | null>("view", null);
  const [items, setItems] = ctx.useState<SuggestionItem[]>("items", []);
  /** Project the queue items were loaded under (sent back with approve/archive/reject/assign). */
  const [itemsProject, setItemsProject] = ctx.useState("items-project", "");
  const [track, setTrack] = ctx.useState("track", "");
  const [trackEntries, setTrackEntries] = ctx.useState<string[]>("track-entries", []);
  /** Project whose entries are currently shown in the browser (list loaded under it). */
  const [trackProject, setTrackProject] = ctx.useState("track-project", "");
  const [archived, setArchived] = ctx.useState("archived", false);
  const [notice, setNotice] = ctx.useState("notice", "");
  const [error, setError] = ctx.useState("error", "");
  const [busy, setBusy] = ctx.useState("busy", false);

  async function load(projectOverride?: string): Promise<void> {
    try {
      const next = await ToolPkg.ipc.call<{ action: string }, SettingsView>(
        IPC_SETTINGS,
        { action: "read" },
        { targetRuntime: "main" },
      );
      setView(next);
      setMemory(next.memoryEnabled);
      setReview(next.reviewEnabled);
      setTodo(next.todoEnabled);
      setAutoSummary(next.autoSummaryEnabled !== false);
      const project = projectOverride ?? next.project;
      const queue = await ToolPkg.ipc.call<ReviewUiArgs, { items?: SuggestionItem[] }>(
        IPC_REVIEW_UI,
        { action: "list", project },
        { targetRuntime: "main" },
      );
      setItems(queue.items ?? []);
      setItemsProject(project);
      dropStaleBrowser(project);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  /** Drops any browser list that was loaded under a different project (never act on stale rows). */
  function dropStaleBrowser(project: string): void {
    if (trackProject !== "" && trackProject !== project) {
      setTrack("");
      setTrackEntries([]);
      setTrackProject("");
    }
  }

  /** Drops the queue list that was loaded under a different project. */
  function dropStaleQueue(project: string): void {
    if (itemsProject !== "" && itemsProject !== project) {
      setItems([]);
      setItemsProject("");
    }
  }

  async function save(): Promise<void> {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const next = await ToolPkg.ipc.call<{ action: string; patch: Partial<SettingsView> }, SettingsView>(
        IPC_SETTINGS,
        {
          action: "save",
          patch: {
            memoryEnabled: memory,
            reviewEnabled: review,
            todoEnabled: todo,
            autoSummaryEnabled: autoSummary,
          },
        },
        { targetRuntime: "main" },
      );
      setView(next);
      setNotice("设置已保存。");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function selectProject(project: string): Promise<void> {
    if (busy) return;
    setBusy(true);
    try {
      const next = await ToolPkg.ipc.call<{ action: string; patch: Partial<SettingsView> }, SettingsView>(
        IPC_SETTINGS,
        { action: "save", patch: { project } },
        { targetRuntime: "main" },
      );
      setView(next);
      setTrack("");
      setTrackEntries([]);
      setTrackProject("");
      setItems([]);
      setItemsProject("");
      setNotice(`已切换到项目 ${project}。`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function retrySummary(): Promise<void> {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const next = await ToolPkg.ipc.call<{ action: string }, SettingsView>(
        IPC_SETTINGS,
        { action: "retry" },
        { targetRuntime: "main" },
      );
      setView(next);
      setNotice("已重试失败的日志总结。");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  /** Lists one track; with `entry` deletes that exact entry (the text shown to the user). */
  async function browse(target: string, isArchived: boolean, entry?: string): Promise<void> {
    if (busy) return;
    setBusy(true);
    try {
      // Deletion always sends the project the displayed list was loaded under,
      // never the currently selected project of the page.
      const current = view !== null ? view.project : "";
      const listProject = entry !== undefined ? browseDeleteProject(trackProject, current) : current;
      if (entry !== undefined && listProject === null) {
        setTrack("");
        setTrackEntries([]);
        setTrackProject("");
        setNotice("列表已过期（项目已切换），已清空旧列表；请重新点开要查看的记忆轨。");
        return;
      }
      const result = await ToolPkg.ipc.call<
        { target: string; archived?: boolean; entry?: string; project?: string },
        { ok?: boolean; entries?: string[]; message?: string }
      >(IPC_BROWSE, { target, archived: isArchived, entry, project: listProject as string }, { targetRuntime: "main" });
      if (entry !== undefined) {
        setNotice(result.message ?? (result.ok ? "已删除。" : "删除失败。"));
        // Reload the list for the SAME project it was loaded under.
        await load();
        const refreshed = await ToolPkg.ipc.call<{ target: string; archived?: boolean; project?: string }, { entries?: string[] }>(
          IPC_BROWSE,
          { target, archived: isArchived, project: listProject as string },
          { targetRuntime: "main" },
        );
        setTrack(target);
        setArchived(isArchived);
        setTrackEntries(refreshed.entries ?? []);
        setTrackProject(listProject as string);
        return;
      }
      setTrack(target);
      setArchived(isArchived);
      setTrackEntries(result.entries ?? []);
      setTrackProject(current);
      setNotice("");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  /** Confirms one queue entry by its stable id (the user clicked the button). */
  async function decide(action: string, id: string, itemProject: string): Promise<void> {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      // The project is the one the queue list was loaded under, not the page selection.
      const project = queueActionProject(itemsProject, view !== null ? view.project : "");
      if (project === null) {
        setItems([]);
        setItemsProject("");
        setNotice("队列列表已过期（项目已切换），已清空旧列表；正在重新加载。");
        await load();
        return;
      }
      const result = await ToolPkg.ipc.call<ReviewUiArgs, { message?: string; ok?: boolean }>(
        IPC_REVIEW_UI,
        { action, ids: [id], project, entryProject: itemProject },
        { targetRuntime: "main" },
      );
      setNotice(result.message ?? (result.ok === false ? "未处理任何条目。" : "已完成。"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  /** Attributes an unassigned queue entry to the project the user picks. */
  async function assign(id: string, target: string, itemProject: string): Promise<void> {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const project = queueActionProject(itemsProject, view !== null ? view.project : "");
      if (project === null) {
        setItems([]);
        setItemsProject("");
        setNotice("队列列表已过期（项目已切换），已清空旧列表；正在重新加载。");
        await load();
        return;
      }
      const result = await ToolPkg.ipc.call<
        ReviewUiArgs,
        { message?: string; ok?: boolean }
      >(IPC_REVIEW_UI, { action: "assign", ids: [id], project, entryProject: itemProject, target }, { targetRuntime: "main" });
      setNotice(result.message ?? (result.ok === false ? "未处理任何条目。" : "已归属。"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  /** Deletes one failed summary job from the queue (the only cleanup entry for unrecoverable jobs). */
  async function deleteFailedJob(id: string): Promise<void> {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const next = await ToolPkg.ipc.call<
        { action: string; ids?: string[] },
        SettingsView & { removed?: number; deleteMessage?: string }
      >(IPC_SETTINGS, { action: "deleteJobs", ids: [id] }, { targetRuntime: "main" });
      setView(next);
      setNotice(next.deleteMessage ?? "已处理。");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  ctx.useEffect("load", () => { void load(); return () => {}; }, []);

  function section(children: ComposeNode[]): ComposeNode {
    return UI.Card(
      {
        fillMaxWidth: true,
        containerColor: colors.surfaceContainerLow,
        shape: { cornerRadius: 14 },
        border: { color: colors.outlineVariant, width: 1 },
        elevation: 0,
      },
      UI.Column({ fillMaxWidth: true, modifier: M.padding(16), spacing: 10 }, children),
    );
  }

  function toggleRow(label: string, hint: string, checked: boolean, onChange: (value: boolean) => void): ComposeNode {
    return UI.Row(
      { fillMaxWidth: true, spacing: 12, verticalAlignment: "center" },
      [
        UI.Column({ weight: 1, spacing: 4 }, [
          UI.Text({ text: label, style: "titleMedium", color: colors.onSurface }),
          UI.Text({ text: hint, style: "bodySmall", color: colors.onSurfaceVariant }),
        ]),
        UI.Switch({ checked, onCheckedChange: onChange }),
      ],
    );
  }

  const content: ComposeNode[] = [
    UI.Text({
      text: "五轨长期记忆：用户档案 / 全局记忆 / 项目关键记忆 / 项目日志 / 每日日志。写入由 AI 通过 memory 工具完成，key 轨需在下方队列确认。",
      style: "bodyMedium",
      color: colors.onSurfaceVariant,
    }),
  ];

  if (view !== null) {
    const projectChips: ComposeNode[] = [];
    for (const dir of view.projects.length > 0 ? view.projects : [view.project]) {
      const label = dir === UNASSIGNED ? "未归属（来源项目不明的建议）" : dir;
      projectChips.push(
        UI.OutlinedButton({ enabled: !busy && dir !== view.project, onClick: () => { void selectProject(dir); } },
          UI.Text({ text: dir === view.project ? `✓ ${label}` : label, inheritStyle: true })),
      );
    }

    const settingsChildren: ComposeNode[] = [
      UI.Text({ text: "记忆", style: "titleMedium", color: colors.onSurface }),
      toggleRow("注入记忆快照", "把用户档案、全局记忆、项目关键记忆写入系统提示", memory, setMemory),
      toggleRow("启用记忆审查", "每 N 轮提醒 AI 回顾并沉淀长期事实", review, setReview),
      toggleRow("启用待办", "开启时允许 AI 使用 dtodo 工具，并在快照列出需要关注的待办", todo, setTodo),
      toggleRow("自动日志总结", "AI 回复后用模型自动追加一条项目日志与每日日志", autoSummary, setAutoSummary),
      UI.Divider({ color: colors.outlineVariant }),
      UI.Text({
        text: `当前项目：${view.project}（项目记忆、队列与统计均按该项目显示）`,
        style: "labelMedium",
        color: colors.onSurfaceVariant,
      }),
      UI.FlowRow({ fillMaxWidth: true, spacing: 8, runSpacing: 6 }, projectChips),
      UI.Text({
        text: `今日 ${view.today} · memory ${view.counts.memory ?? 0} 条 · user ${view.counts.user ?? 0} 条 · key ${view.counts.key ?? 0} 条 · project ${view.counts.project ?? 0} 条 · daily ${view.counts.daily ?? 0} 条`,
        style: "labelMedium",
        color: colors.onSurfaceVariant,
      }),
      UI.Text({
        text: `日志总结队列 ${view.pendingSummary ?? 0} 项` + (view.summaryErrors.length > 0 ? ` · 失败 ${view.summaryErrors.length} 项` : ""),
        style: "labelMedium",
        color: colors.onSurfaceVariant,
      }),
      ...view.summaryErrors.map((message) => UI.Text({ text: message, style: "bodySmall", color: colors.error })),
      ...(view.summaryErrors.length > 0
        ? [
            UI.OutlinedButton(
              { enabled: !busy, onClick: () => { void retrySummary(); } },
              UI.Text({ text: "重试失败总结", inheritStyle: true }),
            ),
            ...(view.failedJobs ?? []).map((job) =>
              UI.Row({ fillMaxWidth: true, spacing: 8, verticalAlignment: "center" }, [
                UI.Text({ text: `失败任务 ${job.id}：${job.error}`, style: "bodySmall", color: colors.error, modifier: M.weight(1) }),
                UI.OutlinedButton(
                  { enabled: !busy, onClick: () => { void deleteFailedJob(job.id); } },
                  UI.Text({ text: "删除该失败任务", inheritStyle: true }),
                ),
              ]),
            ),
          ]
        : []),
      UI.FlowRow({ fillMaxWidth: true, spacing: 12, runSpacing: 6 }, [
        UI.Button({ enabled: !busy, onClick: () => { void save(); } }, UI.Text({ text: busy ? "处理中…" : "保存设置", inheritStyle: true })),
        UI.OutlinedButton({ enabled: !busy, onClick: () => { void load(); } }, UI.Text({ text: "刷新", inheritStyle: true })),
      ]),
    ];
    content.push(section(settingsChildren));

    // Memory browser: per-track entry lists for the selected project.
    const browseChildren: ComposeNode[] = [
      UI.Text({ text: `记忆内容（项目 ${view.project}）`, style: "titleMedium", color: colors.onSurface }),
      UI.Text({ text: "点轨名查看条目，条目右侧可删除。", style: "bodySmall", color: colors.onSurfaceVariant }),
      UI.FlowRow({ fillMaxWidth: true, spacing: 8, runSpacing: 6 }, TRACKS.map((item) =>
        UI.OutlinedButton({ enabled: !busy, onClick: () => { void browse(item.key, false); } },
          UI.Text({ text: item.label, inheritStyle: true })))),
      UI.FlowRow({ fillMaxWidth: true, spacing: 8, runSpacing: 6 }, [
        UI.OutlinedButton({ enabled: !busy, onClick: () => { void browse("memory", true); } }, UI.Text({ text: "全局归档", inheritStyle: true })),
        UI.OutlinedButton({ enabled: !busy, onClick: () => { void browse("user", true); } }, UI.Text({ text: "档案归档", inheritStyle: true })),
        UI.OutlinedButton({ enabled: !busy, onClick: () => { void browse("key", true); } }, UI.Text({ text: "关键记忆归档", inheritStyle: true })),
      ]),
    ];
    if (track !== "") {
      browseChildren.push(
        UI.Divider({ color: colors.outlineVariant }),
        UI.Text({
          text: `${track}${archived ? "（归档）" : ""} · ${trackEntries.length} 条`,
          style: "labelMedium",
          color: colors.onSurfaceVariant,
        }),
      );
      if (trackEntries.length === 0) {
        browseChildren.push(UI.Text({ text: "这一轨还是空的。", style: "bodyMedium", color: colors.onSurfaceVariant }));
      } else {
        for (const entry of trackEntries) {
          browseChildren.push(
            UI.Row({ fillMaxWidth: true, spacing: 8, verticalAlignment: "center" }, [
              UI.Text({ text: entry, style: "bodySmall", color: colors.onSurface, modifier: M.weight(1) }),
              UI.OutlinedButton({ enabled: !busy, onClick: () => { void browse(track, archived, entry); } },
                UI.Text({ text: "删除", inheritStyle: true })),
            ]),
          );
        }
      }
    }
    content.push(section(browseChildren));

    const queueChildren: ComposeNode[] = [
      UI.Text({ text: `待确认队列（项目 ${view.project} · ${view.pending} 条）`, style: "titleMedium", color: colors.onSurface }),
      UI.Text({ text: "AI 写入项目关键记忆（key 轨）时先进入这里，你确认后才写入并注入上下文。", style: "bodySmall", color: colors.onSurfaceVariant }),
    ];
    if (items.length === 0) {
      queueChildren.push(UI.Text({ text: "队列为空。", style: "bodyMedium", color: colors.onSurfaceVariant }));
    } else {
      for (const item of items) {
        const unassigned = item.projectDir === UNASSIGNED;
        const buttons: ComposeNode[] = [
          UI.OutlinedButton({ enabled: !busy && !unassigned, onClick: () => { void decide("approve", item.id, item.projectDir); } }, UI.Text({ text: "采纳", inheritStyle: true })),
          UI.OutlinedButton({ enabled: !busy && !unassigned, onClick: () => { void decide("archive", item.id, item.projectDir); } }, UI.Text({ text: "归档", inheritStyle: true })),
          UI.OutlinedButton({ enabled: !busy, onClick: () => { void decide("reject", item.id, item.projectDir); } }, UI.Text({ text: "拒绝", inheritStyle: true })),
        ];
        if (unassigned) {
          const others = view.projects.filter((dir) => dir !== UNASSIGNED);
          for (const dir of others) {
            buttons.push(
              UI.OutlinedButton({ enabled: !busy, onClick: () => { void assign(item.id, dir, item.projectDir); } },
                UI.Text({ text: `归属到 ${dir}`, inheritStyle: true })),
            );
          }
        }
        queueChildren.push(
          UI.Column({ fillMaxWidth: true, spacing: 4, modifier: M.padding(0, 8, 0, 0) }, [
            UI.Text({
              text: `[${item.target}] ${item.reason}${unassigned ? " · 来源项目不明，请先确认归属" : ""}`,
              style: "labelMedium",
              color: colors.onSurfaceVariant,
            }),
            UI.Text({ text: item.content, style: "bodyMedium", color: colors.onSurface }),
            UI.FlowRow({ fillMaxWidth: true, spacing: 8, runSpacing: 4 }, buttons),
          ]),
        );
      }
    }
    content.push(section(queueChildren));
  } else if (error === "") {
    content.push(UI.Text({ text: "正在加载…", style: "bodyMedium", color: colors.onSurfaceVariant }));
  }

  if (notice !== "") content.push(UI.Text({ text: notice, style: "bodySmall", color: colors.onSurfaceVariant }));
  if (error !== "") content.push(UI.Text({ text: error, style: "bodyMedium", color: colors.error }));

  return UI.ScrollArea(
    { key: "memory-evolve-settings-page", modifier: M.fillMaxSize(), thumbVisibility: true },
    UI.Box(
      { contentAlignment: "topCenter", modifier: M.fillMaxWidth().padding(16, 16, 16, 24) },
      UI.Column({ modifier: M.widthIn(0, 720).fillMaxWidth(), spacing: 16 }, content),
    ),
  );
}
