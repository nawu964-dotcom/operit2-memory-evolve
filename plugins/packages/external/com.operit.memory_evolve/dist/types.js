"use strict";
/**
 * Shared plain types and text helpers for the Memory Evolve core.
 * All file access goes through the host VFS (Tools.Files), so every
 * operation that previously used node:fs is asynchronous here.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ENTRY_DELIMITER = void 0;
exports.isValidDateString = isValidDateString;
exports.startOfDay = startOfDay;
exports.timeStamp = timeStamp;
exports.projectHash = projectHash;
exports.projectLabel = projectLabel;
exports.ENTRY_DELIMITER = "\n§\n";
/** Shared date validation for YYYY-MM-DD tool arguments (since / until / due / date). */
function isValidDateString(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
        return false;
    const [y, m, d] = value.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}
function startOfDay(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}
function timeStamp(date = new Date()) {
    const hh = String(date.getHours()).padStart(2, "0");
    const mm = String(date.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
}
/** Stable short hash of a workspace path (djb2, 8 hex chars). */
function projectHash(path) {
    let h = 5381;
    for (let i = 0; i < path.length; i++)
        h = ((h * 33) ^ path.charCodeAt(i)) >>> 0;
    return h.toString(16).padStart(8, "0");
}
/** Last path segment, used as the human-readable project label in daily logs. */
function projectLabel(path) {
    if (!path)
        return "";
    const trimmed = path.replace(/\/+$/, "");
    const leaf = trimmed.slice(trimmed.lastIndexOf("/") + 1);
    return leaf.slice(0, 40);
}
