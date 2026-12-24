/* METADATA
{
  "api_version": "2.0.1",
  "name": "memory_evolve",
  "display_name": {
    "zh": "记忆进化工具",
    "en": "Memory Evolve Tools"
  },
  "description": {
    "zh": "五轨长期记忆（用户档案 / 全局记忆 / 项目关键记忆 / 项目日志 / 每日日志）、四轨待办与记忆审查确认队列。",
    "en": "Five-track long-term memory, four-track todos and the memory review confirmation queue."
  },
  "enabledByDefault": true,
  "category": "Memory",
  "tools": [
    {
      "name": "memory",
      "display": {"label": {"zh": "记忆读写", "en": "Memory"}, "icon": "Psychology"},
      "description": {
        "zh": "读写五轨长期记忆。target：memory 全局事实 / user 用户档案 / key 项目关键记忆（add 进待确认队列）/ project 项目日志 / daily 每日日志。action：add|replace|remove|archive|list|expand|search（跨轨+归档一并搜索，只需 filter；每日日志会搜索所有日期，含历史文件）。",
        "en": "Read and write the five long-term memory tracks."
      },
      "parameters": [
        {"name": "action", "description": {"zh": "操作类型：add / replace / remove / archive / list / expand / search（需 filter，可省 target）", "en": "Action"}, "type": "string", "required": true},
        {"name": "target", "description": {"zh": "记忆轨：memory / user / key / project / daily（search 时可省略）", "en": "Track (optional for search)"}, "type": "string", "required": false},
        {"name": "content", "description": {"zh": "条目内容（add / replace）", "en": "Entry content"}, "type": "string", "required": false},
        {"name": "match", "description": {"zh": "唯一子串，用于 replace / remove / archive 匹配单条条目", "en": "Unique substring for replace/remove/archive"}, "type": "string", "required": false},
        {"name": "filter", "description": {"zh": "list 的关键词过滤（大小写不敏感）；search 的搜索词", "en": "list filter / search needle"}, "type": "string", "required": false},
        {"name": "since", "description": {"zh": "list 起始日期 YYYY-MM-DD（daily 轨按日期跨文件查）", "en": "list start date"}, "type": "string", "required": false},
        {"name": "until", "description": {"zh": "list 结束日期 YYYY-MM-DD", "en": "list end date"}, "type": "string", "required": false},
        {"name": "limit", "description": {"zh": "list 返回条数上限", "en": "list limit"}, "type": "integer", "required": false},
        {"name": "recent", "description": {"zh": "list 按最新优先", "en": "list newest first"}, "type": "boolean", "required": false},
        {"name": "archived", "description": {"zh": "list 时改为查询归档文件（memory / user / key）", "en": "list archived entries"}, "type": "boolean", "required": false},
        {"name": "summary", "description": {"zh": "key 轨新条目的一行摘要标签", "en": "one-line summary tag for key entries"}, "type": "string", "required": false}
      ]
    },
    {
      "name": "dtodo",
      "display": {"label": {"zh": "待办管理", "en": "Todos"}, "icon": "Assignment"},
      "description": {
        "zh": "四轨待办管理。target：life / work / project / daily（list 时也可用 all）。action：list|add|done|update|remove。默认 list 只显示需要关注的条目（逾期/今日到期/当前项目/重要紧急）。",
        "en": "Four-track todo management."
      },
      "parameters": [
        {"name": "action", "description": {"zh": "操作类型：list / add / done / update / remove", "en": "Action"}, "type": "string", "required": true},
        {"name": "target", "description": {"zh": "待办轨：life / work / project / daily（list 时可用 all）", "en": "Track"}, "type": "string", "required": false},
        {"name": "content", "description": {"zh": "待办内容（add / update）", "en": "Todo text"}, "type": "string", "required": false},
        {"name": "id", "description": {"zh": "待办 id（done / update / remove）", "en": "Todo id"}, "type": "string", "required": false},
        {"name": "quadrant", "description": {"zh": "四象限：q1 重要且紧急 / q2 重要不紧急 / q3 紧急不重要 / q4 不重要不紧急", "en": "Quadrant q1-q4"}, "type": "string", "required": false},
        {"name": "important", "description": {"zh": "是否重要（替代 quadrant）", "en": "important flag"}, "type": "boolean", "required": false},
        {"name": "urgent", "description": {"zh": "是否紧急（替代 quadrant）", "en": "urgent flag"}, "type": "boolean", "required": false},
        {"name": "due", "description": {"zh": "截止日期 YYYY-MM-DD", "en": "Due date"}, "type": "string", "required": false},
        {"name": "status", "description": {"zh": "状态：pending / doing / done / blocked / cancelled", "en": "Status"}, "type": "string", "required": false},
        {"name": "cat", "description": {"zh": "分类标签", "en": "Category"}, "type": "string", "required": false},
        {"name": "all", "description": {"zh": "list 返回全部（不截断）", "en": "list all"}, "type": "boolean", "required": false},
        {"name": "past", "description": {"zh": "list 同时查询过往每日待办", "en": "list past daily todos"}, "type": "boolean", "required": false},
        {"name": "expired", "description": {"zh": "与 past 合用，包含已过期的遗留条目", "en": "include expired past items"}, "type": "boolean", "required": false},
        {"name": "date", "description": {"zh": "daily 轨指定日期 YYYY-MM-DD（list / done / update / remove 均支持）", "en": "daily track date for list/done/update/remove"}, "type": "string", "required": false}
      ]
    },
    {
      "name": "memory_review",
      "display": {"label": {"zh": "记忆审查", "en": "Memory Review"}, "icon": "Rule"},
      "description": {
        "zh": "查看本项目的记忆审查待确认队列，或标记本轮记忆审查已完成。action：list（只看本项目的建议）/ done（审查计数归零）。approve / archive / reject 只能由用户在「记忆进化」设置页点击确认，模型调用会被拒绝。",
        "en": "List this project's pending review suggestions or mark the review complete. Approve/archive/reject are user-only in the settings page."
      },
      "parameters": [
        {"name": "action", "description": {"zh": "操作类型：list / done（approve / archive / reject 仅限用户在设置页确认）", "en": "Action"}, "type": "string", "required": true},
        {"name": "ids", "description": {"zh": "条目 id（approve / archive / reject 时需要，来自 list 返回）", "en": "Entry ids from list"}, "type": "array", "required": false}
      ]
    }
  ]
}
*/
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.memory = memory;
exports.dtodo = dtodo;
exports.memory_review = memory_review;
const IPC = {
    memory: "memory_evolve.memory",
    todo: "memory_evolve.todo",
    review: "memory_evolve.review",
};
/** Reads the current conversation id supplied by the host runtime. */
function chatId() {
    return typeof getChatId === "function" ? getChatId() ?? null : null;
}
/** Reads/writes the five memory tracks through the single main-runtime owner. */
async function memory(args) {
    return ToolPkg.ipc.call(IPC.memory, { request: args, chatId: chatId() }, { targetRuntime: "main" });
}
/** Four-track todo tool. */
async function dtodo(args) {
    return ToolPkg.ipc.call(IPC.todo, { request: args, chatId: chatId() }, { targetRuntime: "main" });
}
/** Review queue operations and review-complete marker. */
async function memory_review(args) {
    return ToolPkg.ipc.call(IPC.review, { request: args, chatId: chatId() }, { targetRuntime: "main" });
}
