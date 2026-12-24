# 回滚说明（v0.2.0 首次发布）

备份时间标签：`20261224-1400`

## 一、备份位置（完整路径）

| # | 内容 | 备份路径 |
| --- | --- | --- |
| 1 | 源码（整目录） | `/sdcard/Download/BlueFishApps/memory_evolve-src.bak-0.2.0-20261224-1400` |
| 2 | 安装缓存（整目录） | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/cache/toolpkg/com.operit.memory_evolve-3c08a393.bak-0.2.0-20261224-1400` |
| 3 | 插件数据（整目录） | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/plugin_data/space/com.operit.memory_evolve.bak-0.2.0-20261224-1400` |
| 4 | 已安装包文件 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/extensions/device/packages/com.operit.memory_evolve-0.1.0.toolpkg.bak-0.2.0-20261224-1400` |
| 5 | 插件配置目录 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/extensions/device/plugins/configs/com.operit.memory_evolve.bak-0.2.0-20261224-1400` |

旧备份一律保留，不删。

## 二、回滚步骤

### 档位 A：只回退源码

```bash
R=/sdcard/Download/BlueFishApps/memory_evolve-repo
P=$R/plugins/packages/external/com.operit.memory_evolve
rm -rf "$P"
cp -a /sdcard/Download/BlueFishApps/memory_evolve-src.bak-0.2.0-20261224-1400/com.operit.memory_evolve "$P"
cd "$P" && tsc -p tsconfig.json
cd "$R" && python3 build_toolpkg.py
```

### 档位 B：连安装缓存与插件数据一起回退

1. 先把上表第 1~5 项备份目录改回原名（去掉 `.bak-0.2.0-20261224-1400` 后缀）
2. 重新导入旧版本包：`com.operit.memory_evolve-0.1.0.toolpkg`
3. 重启 Operit 确认插件列表与设置页

### 档位 C：只回退数据（改坏了记忆文件）

```bash
D=/sdcard/operit2/identities/identity-1796361732975-02abbcd1/plugin_data/space/com.operit.memory_evolve
rm -rf "$D"
cp -a "$D.bak-0.2.0-20261224-1400" "$D"
```
