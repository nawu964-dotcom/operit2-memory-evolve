"use strict";
/**
 * Pure page-side state rules for the settings screen (kept outside the Compose
 * DSL module so they can be checked directly by the IPC test).
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.browseDeleteProject = browseDeleteProject;
exports.queueActionProject = queueActionProject;
/**
 * Project to send with a memory deletion: always the project the displayed
 * list was loaded under. Returns null when that list is stale (the page has
 * since switched to another project), so the caller must drop the list instead
 * of sending a delete for the wrong project.
 */
function browseDeleteProject(listProject, currentProject) {
    if (listProject === "" || listProject !== currentProject)
        return null;
    return listProject;
}
/**
 * Project to send with a queue decision (approve / archive / reject / assign):
 * the project the queue list was loaded under. Returns null when the list is
 * stale and must be cleared and reloaded before any action.
 */
function queueActionProject(itemsProject, currentProject) {
    if (itemsProject === "" || itemsProject !== currentProject)
        return null;
    return itemsProject;
}
