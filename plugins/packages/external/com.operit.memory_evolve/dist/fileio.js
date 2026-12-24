"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.vfsJoin = vfsJoin;
exports.vfsDirname = vfsDirname;
/** VFS path join that never introduces a double slash. */
function vfsJoin(base, leaf) {
    return base.replace(/\/+$/, "") + "/" + leaf.replace(/^\/+/, "");
}
/** Parent directory of a VFS path. */
function vfsDirname(path) {
    const trimmed = path.replace(/\/+$/, "");
    const index = trimmed.lastIndexOf("/");
    return index <= 0 ? "/" : trimmed.slice(0, index);
}
