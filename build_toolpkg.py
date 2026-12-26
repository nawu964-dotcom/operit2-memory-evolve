#!/usr/bin/env python3
"""打包记忆进化为 .toolpkg（zip；manifest.json 与 dist/main.js 必须在归档根）。

出包前硬校验三处版本一致：manifest.json 的 version、CHANGELOG 首段、README 下载链接；
不一致直接退出。本机无 zip 命令，走 Python zipfile。
"""
import json
import os
import re
import sys
import zipfile

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "plugins", "packages", "external", "com.operit.memory_evolve")
OUT_DIR = os.path.join(ROOT, "artifacts")

SKIP_DIRS = {"tools", "node_modules", "__pycache__", ".git", "dist-test", "node_modules", "scripts"}
SKIP_FILES = set()
SKIP_EXT = {".pyc", ".ts.map"}


def collect():
    rows = []
    for base, dirs, files in os.walk(SRC):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for name in files:
            # .nomedia 随包保留（与本地 scripts/build.py 的打包结果一致），其余隐藏文件仍跳过
            if (name.startswith(".") and name != ".nomedia") or name in SKIP_FILES:
                continue
            if os.path.splitext(name)[1] in SKIP_EXT:
                continue
            full = os.path.join(base, name)
            rel = os.path.relpath(full, SRC).replace(os.sep, "/")
            rows.append((full, rel))
    rows.sort(key=lambda row: row[1])
    return rows


def check_docs(version):
    errors = []
    changelog = os.path.join(ROOT, "CHANGELOG.md")
    if os.path.exists(changelog):
        with open(changelog, encoding="utf-8") as handle:
            text = handle.read()
        found = re.findall(r"^##\s*\[?v?([0-9][0-9A-Za-z.\-]*)", text, re.M)
        if not found:
            errors.append("CHANGELOG.md 找不到版本标题")
        elif found[0].lstrip("v") != version:
            errors.append("CHANGELOG.md 首段版本是 %s，而 manifest 是 %s" % (found[0], version))
    else:
        errors.append("CHANGELOG.md 缺失")

    readme = os.path.join(ROOT, "README.md")
    if os.path.exists(readme):
        with open(readme, encoding="utf-8") as handle:
            text = handle.read()
        links = re.findall(r"releases/download/v([0-9][0-9A-Za-z.\-]*)/", text)
        if not links:
            errors.append("README.md 里没有指到具体版本的 Release 下载链接")
        for link_version in set(links):
            if link_version != version:
                errors.append("README.md 下载链接版本是 %s，而 manifest 是 %s" % (link_version, version))
    else:
        errors.append("README.md 缺失")

    readme_plugin = os.path.join(SRC, "README.md")
    if os.path.exists(readme_plugin):
        with open(readme_plugin, encoding="utf-8") as handle:
            text = handle.read()
        links = re.findall(r"releases/download/v([0-9][0-9A-Za-z.\-]*)/", text)
        for link_version in set(links):
            if link_version != version:
                errors.append("插件 README 下载链接版本是 %s，而 manifest 是 %s" % (link_version, version))

    if errors:
        print("出包被拒绝，文档与版本不一致：")
        for item in errors:
            print("  - " + item)
        return False
    print("文档一致性校验：通过（manifest / CHANGELOG / README 均为 %s）" % version)
    return True


def main():
    manifest_path = os.path.join(SRC, "manifest.json")
    with open(manifest_path, encoding="utf-8") as handle:
        manifest = json.load(handle)
    version = manifest.get("version", "0.0.0")
    package_id = manifest["toolpkg_id"]

    tag = os.environ.get("RELEASE_TAG", "v" + version)
    if tag != "v" + version:
        sys.exit("RELEASE_TAG %s 与 manifest version %s 不一致" % (tag, version))

    if not check_docs(version):
        sys.exit(1)

    os.makedirs(OUT_DIR, exist_ok=True)
    target = os.path.join(OUT_DIR, "%s-%s.toolpkg" % (package_id, version))

    rows = collect()
    names = [rel for _, rel in rows]
    if "manifest.json" not in names:
        sys.exit("manifest.json 必须在归档根目录")
    if manifest.get("main") not in names:
        sys.exit("main 入口文件缺失: %s" % manifest.get("main"))
    for res in manifest.get("resources", []):
        if res.get("path") not in names:
            sys.exit("resources 声明的文件不存在: %s" % res.get("path"))
    for sub in manifest.get("subpackages", []):
        if sub.get("entry") not in names:
            sys.exit("子包入口文件缺失: %s" % sub.get("entry"))
    for rel in ("README.md", "plugins/packages/external/com.operit.memory_evolve/README.md"):
        path = os.path.join(ROOT, rel)
        if os.path.exists(path):
            with open(path, encoding="utf-8") as handle:
                text = handle.read()
            for bad in ("list / approve / archive / reject / done", "userConfirmed"):
                if bad in text:
                    sys.exit("文档仍含已移除的审查操作说明: %s (%s)" % (bad, rel))
    if any(name.startswith("dist-test/") or "/dist-test/" in name for name in names):
        sys.exit("编译测试产物 dist-test 不允许进包")

    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as archive:
        for full, rel in rows:
            archive.write(full, rel)

    with zipfile.ZipFile(target) as archive:
        listed = archive.namelist()
    print("产物:", target)
    print("大小: %d 字节" % os.path.getsize(target))
    print("条目: %d 个" % len(listed))
    for name in listed:
        print("  -", name)
    print("OK")


if __name__ == "__main__":
    main()
