#!/usr/bin/env python3
"""Build Memory Evolve: tsc -> prepend METADATA to dist/tools.js -> pack .toolpkg."""
import os
import subprocess
import sys
import zipfile

BASE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PKG = os.path.join(BASE, "com.operit.memory_evolve")
ARTIFACT_DIR = os.path.join(BASE, "artifacts")


def main() -> int:
    # 1. TypeScript compile
    result = subprocess.run(["tsc", "-p", "tsconfig.json"], cwd=PKG)
    if result.returncode != 0:
        print("tsc failed", file=sys.stderr)
        return result.returncode

    # 2. Prepend the subpackage METADATA comment block to the compiled entry
    meta_path = os.path.join(PKG, "src", "tools.metadata.txt")
    tools_js = os.path.join(PKG, "dist", "tools.js")
    with open(meta_path, "r", encoding="utf-8") as fh:
        meta = fh.read()
    with open(tools_js, "r", encoding="utf-8") as fh:
        body = fh.read()
    if not body.startswith("/* METADATA"):
        with open(tools_js, "w", encoding="utf-8") as fh:
            fh.write(meta + "\n" + body)

    # 3. Pack the .toolpkg (manifest at archive root)
    with open(os.path.join(PKG, "manifest.json"), "r", encoding="utf-8") as fh:
        import json

        version = json.load(fh)["version"]
    os.makedirs(ARTIFACT_DIR, exist_ok=True)
    out = os.path.join(ARTIFACT_DIR, f"com.operit.memory_evolve-{version}.toolpkg")
    if os.path.exists(out):
        os.remove(out)
    roots = ["manifest.json", "package.json", "tsconfig.json", "README.md"]
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zf:
        for name in roots:
            zf.write(os.path.join(PKG, name), name)
        for folder in ["dist", "src", "tests", "resources"]:
            for root, _dirs, files in os.walk(os.path.join(PKG, folder)):
                for name in files:
                    full = os.path.join(root, name)
                    zf.write(full, os.path.relpath(full, PKG))
    print("artifact:", out, os.path.getsize(out), "bytes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
