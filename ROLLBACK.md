# 回滚说明（v1.0.9）

备份时间标签：`20261226-1331`（回滚到 1.0.8 的现场）

## 一、备份位置（完整路径）

| # | 内容 | 备份路径 |
| --- | --- | --- |
| 1 | 源码（整目录） | `/sdcard/Download/BlueFishApps/memory_evolve-src.bak-1.0.8-20261226-1331` |
| 2 | 仓库（整目录） | `/sdcard/Download/BlueFishApps/memory_evolve-repo.bak-1.0.8-20261226-1331` |
| 3 | 安装缓存 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/cache/toolpkg/com.operit.memory_evolve-3c08a393.bak-1.0.8-20261226-1331` |
| 4 | 插件数据 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/plugin_data/space/com.operit.memory_evolve.bak-1.0.8-20261226-1331` |
| 5 | 已安装包文件 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/extensions/device/packages/com.operit.memory_evolve-0.1.0.toolpkg.bak-1.0.8-20261226-1331` |
| 6 | 插件配置目录 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/extensions/device/plugins/configs/com.operit.memory_evolve.bak-1.0.8-20261226-1331` |

旧备份（1.0.8-20261226-1122 及更早系列）一律保留。

## 二、回滚步骤

### 档位 A：只回退源码

```bash
R=/sdcard/Download/BlueFishApps/memory_evolve-repo
P=$R/plugins/packages/external/com.operit.memory_evolve
rm -rf "$P"
cp -a /sdcard/Download/BlueFishApps/memory_evolve-src.bak-1.0.8-20261226-1331/com.operit.memory_evolve "$P"
cd "$P" && tsc -p tsconfig.json
cd "$R" && python3 build_toolpkg.py
```

### 档位 B：连安装缓存与插件数据一起回退

把上表第 1~6 项备份目录改回原名（去掉 `.bak-1.0.8-20261226-1331` 后缀），重新导入 `com.operit.memory_evolve-1.0.8.toolpkg`，重启 Operit。

### 档位 C：只回退数据

```bash
D=/sdcard/operit2/identities/identity-1796361732975-02abbcd1/plugin_data/space/com.operit.memory_evolve
rm -rf "$D"
cp -a "$D.bak-1.0.8-20261226-1331" "$D"
```

---

# 回滚说明（v1.0.8）

备份时间标签：`20261226-1122`（回滚到 1.0.7 的现场）

## 一、备份位置（完整路径）

| # | 内容 | 备份路径 |
| --- | --- | --- |
| 1 | 源码（整目录） | `/sdcard/Download/BlueFishApps/memory_evolve-src.bak-1.0.7-20261226-1122` |
| 2 | 仓库（整目录） | `/sdcard/Download/BlueFishApps/memory_evolve-repo.bak-1.0.7-20261226-1122` |
| 3 | 安装缓存 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/cache/toolpkg/com.operit.memory_evolve-3c08a393.bak-1.0.7-20261226-1122` |
| 4 | 插件数据 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/plugin_data/space/com.operit.memory_evolve.bak-1.0.7-20261226-1122` |
| 5 | 已安装包文件 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/extensions/device/packages/com.operit.memory_evolve-0.1.0.toolpkg.bak-1.0.7-20261226-1122` |
| 6 | 插件配置目录 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/extensions/device/plugins/configs/com.operit.memory_evolve.bak-1.0.7-20261226-1122` |

旧备份（1.0.7-20261225-1444 及更早系列）一律保留。

## 二、回滚步骤

### 档位 A：只回退源码

```bash
R=/sdcard/Download/BlueFishApps/memory_evolve-repo
P=$R/plugins/packages/external/com.operit.memory_evolve
rm -rf "$P"
cp -a /sdcard/Download/BlueFishApps/memory_evolve-src.bak-1.0.7-20261226-1122/com.operit.memory_evolve "$P"
cd "$P" && tsc -p tsconfig.json
cd "$R" && python3 build_toolpkg.py
```

### 档位 B：连安装缓存与插件数据一起回退

把上表第 1~6 项备份目录改回原名（去掉 `.bak-1.0.7-20261226-1122` 后缀），重新导入 `com.operit.memory_evolve-1.0.7.toolpkg`，重启 Operit。

### 档位 C：只回退数据

```bash
D=/sdcard/operit2/identities/identity-1796361732975-02abbcd1/plugin_data/space/com.operit.memory_evolve
rm -rf "$D"
cp -a "$D.bak-1.0.7-20261226-1122" "$D"
```

---

# 回滚说明（v1.0.7）

备份时间标签：`20261225-1444`（回滚到 1.0.6 的现场）

## 一、备份位置（完整路径）

| # | 内容 | 备份路径 |
| --- | --- | --- |
| 1 | 源码（整目录） | `/sdcard/Download/BlueFishApps/memory_evolve-src.bak-1.0.6-20261225-1444` |
| 2 | 仓库（整目录） | `/sdcard/Download/BlueFishApps/memory_evolve-repo.bak-1.0.6-20261225-1444` |
| 3 | 安装缓存 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/cache/toolpkg/com.operit.memory_evolve-3c08a393.bak-1.0.6-20261225-1444` |
| 4 | 插件数据 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/plugin_data/space/com.operit.memory_evolve.bak-1.0.6-20261225-1444` |
| 5 | 已安装包文件 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/extensions/device/packages/com.operit.memory_evolve-0.1.0.toolpkg.bak-1.0.6-20261225-1444` |
| 6 | 插件配置目录 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/extensions/device/plugins/configs/com.operit.memory_evolve.bak-1.0.6-20261225-1444` |

旧备份（1.0.6-20261225-0837 及更早系列）一律保留。

## 二、回滚步骤

### 档位 A：只回退源码

```bash
R=/sdcard/Download/BlueFishApps/memory_evolve-repo
P=$R/plugins/packages/external/com.operit.memory_evolve
rm -rf "$P"
cp -a /sdcard/Download/BlueFishApps/memory_evolve-src.bak-1.0.6-20261225-1444/com.operit.memory_evolve "$P"
cd "$P" && tsc -p tsconfig.json
cd "$R" && python3 build_toolpkg.py
```

### 档位 B：连安装缓存与插件数据一起回退

把上表第 1~6 项备份目录改回原名（去掉 `.bak-1.0.6-20261225-1444` 后缀），重新导入 `com.operit.memory_evolve-1.0.6.toolpkg`，重启 Operit。

### 档位 C：只回退数据

```bash
D=/sdcard/operit2/identities/identity-1796361732975-02abbcd1/plugin_data/space/com.operit.memory_evolve
rm -rf "$D"
cp -a "$D.bak-1.0.6-20261225-1444" "$D"
```

---

# 回滚说明（v1.0.6）

备份时间标签：`20261225-0837`

## 一、备份位置（完整路径）

| # | 内容 | 备份路径 |
| --- | --- | --- |
| 1 | 源码（整目录） | `/sdcard/Download/BlueFishApps/memory_evolve-src.bak-1.0.6-20261225-0837` |
| 2 | 仓库（整目录） | `/sdcard/Download/BlueFishApps/memory_evolve-repo.bak-1.0.6-20261225-0837` |
| 3 | 安装缓存 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/cache/toolpkg/com.operit.memory_evolve-3c08a393.bak-1.0.6-20261225-0837` |
| 4 | 插件数据 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/plugin_data/space/com.operit.memory_evolve.bak-1.0.6-20261225-0837` |
| 5 | 已安装包文件 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/extensions/device/packages/com.operit.memory_evolve-0.1.0.toolpkg.bak-1.0.6-20261225-0837` |
| 6 | 插件配置目录 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/extensions/device/plugins/configs/com.operit.memory_evolve.bak-1.0.6-20261225-0837` |

旧备份（1.0.5、1.0.4、0.3.0、0.2.0 系列）一律保留。

## 二、回滚步骤

### 档位 A：只回退源码

```bash
R=/sdcard/Download/BlueFishApps/memory_evolve-repo
P=$R/plugins/packages/external/com.operit.memory_evolve
rm -rf "$P"
cp -a /sdcard/Download/BlueFishApps/memory_evolve-src.bak-1.0.6-20261225-0837/com.operit.memory_evolve "$P"
cd "$P" && tsc -p tsconfig.json
cd "$R" && python3 build_toolpkg.py
```

### 档位 B：连安装缓存与插件数据一起回退

把上表第 1~6 项备份目录改回原名（去掉 `.bak-1.0.6-20261225-0837` 后缀），重新导入 `com.operit.memory_evolve-1.0.5.toolpkg`，重启 Operit。

### 档位 C：只回退数据

```bash
D=/sdcard/operit2/identities/identity-1796361732975-02abbcd1/plugin_data/space/com.operit.memory_evolve
rm -rf "$D"
cp -a "$D.bak-1.0.6-20261225-0837" "$D"
```

---

# 回滚说明（v1.0.5）

备份时间标签：`20261225-0253`

## 一、备份位置（完整路径）

| # | 内容 | 备份路径 |
| --- | --- | --- |
| 1 | 源码（整目录） | `/sdcard/Download/BlueFishApps/memory_evolve-src.bak-1.0.5-20261225-0253` |
| 2 | 仓库（整目录） | `/sdcard/Download/BlueFishApps/memory_evolve-repo.bak-1.0.5-20261225-0253` |
| 3 | 安装缓存 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/cache/toolpkg/com.operit.memory_evolve-3c08a393.bak-1.0.5-20261225-0253` |
| 4 | 插件数据 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/plugin_data/space/com.operit.memory_evolve.bak-1.0.5-20261225-0253` |
| 5 | 已安装包文件 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/extensions/device/packages/com.operit.memory_evolve-0.1.0.toolpkg.bak-1.0.5-20261225-0253` |
| 6 | 插件配置目录 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/extensions/device/plugins/configs/com.operit.memory_evolve.bak-1.0.5-20261225-0253` |

旧备份（1.0.4、0.3.0、0.2.0 系列）一律保留。

## 二、回滚步骤

### 档位 A：只回退源码

```bash
R=/sdcard/Download/BlueFishApps/memory_evolve-repo
P=$R/plugins/packages/external/com.operit.memory_evolve
rm -rf "$P"
cp -a /sdcard/Download/BlueFishApps/memory_evolve-src.bak-1.0.5-20261225-0253/com.operit.memory_evolve "$P"
cd "$P" && tsc -p tsconfig.json
cd "$R" && python3 build_toolpkg.py
```

### 档位 B：连安装缓存与插件数据一起回退

把上表第 1~6 项备份目录改回原名（去掉 `.bak-1.0.5-20261225-0253` 后缀），重新导入 `com.operit.memory_evolve-1.0.4.toolpkg`，重启 Operit。

### 档位 C：只回退数据

```bash
D=/sdcard/operit2/identities/identity-1796361732975-02abbcd1/plugin_data/space/com.operit.memory_evolve
rm -rf "$D"
cp -a "$D.bak-1.0.5-20261225-0253" "$D"
```

---

# 回滚说明（v1.0.4）

备份时间标签：`20261225-0038`

## 一、备份位置（完整路径）

| # | 内容 | 备份路径 |
| --- | --- | --- |
| 1 | 源码（整目录） | `/sdcard/Download/BlueFishApps/memory_evolve-src.bak-1.0.4-20261225-0038` |
| 2 | 仓库（整目录） | `/sdcard/Download/BlueFishApps/memory_evolve-repo.bak-1.0.4-20261225-0038` |
| 3 | 安装缓存 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/cache/toolpkg/com.operit.memory_evolve-3c08a393.bak-1.0.4-20261225-0038` |
| 4 | 插件数据 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/plugin_data/space/com.operit.memory_evolve.bak-1.0.4-20261225-0038` |
| 5 | 已安装包文件 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/extensions/device/packages/com.operit.memory_evolve-0.1.0.toolpkg.bak-1.0.4-20261225-0038` |
| 6 | 插件配置目录 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/extensions/device/plugins/configs/com.operit.memory_evolve.bak-1.0.4-20261225-0038` |

旧备份（0.3.0-20261224-1521、0.2.0-20261224-1400 系列）一律保留。

## 二、回滚步骤

### 档位 A：只回退源码

```bash
R=/sdcard/Download/BlueFishApps/memory_evolve-repo
P=$R/plugins/packages/external/com.operit.memory_evolve
rm -rf "$P"
cp -a /sdcard/Download/BlueFishApps/memory_evolve-src.bak-1.0.4-20261225-0038/com.operit.memory_evolve "$P"
cd "$P" && tsc -p tsconfig.json
cd "$R" && python3 build_toolpkg.py
```

### 档位 B：连安装缓存与插件数据一起回退

把上表第 1~6 项备份目录改回原名（去掉 `.bak-1.0.4-20261225-0038` 后缀），重新导入 `com.operit.memory_evolve-0.3.0.toolpkg`，重启 Operit。

### 档位 C：只回退数据

```bash
D=/sdcard/operit2/identities/identity-1796361732975-02abbcd1/plugin_data/space/com.operit.memory_evolve
rm -rf "$D"
cp -a "$D.bak-1.0.4-20261225-0038" "$D"
```

---

# 回滚说明（v0.3.0）

备份时间标签：`20261224-1521`

## 一、备份位置（完整路径）

| # | 内容 | 备份路径 |
| --- | --- | --- |
| 1 | 源码（整目录） | `/sdcard/Download/BlueFishApps/memory_evolve-src.bak-0.3.0-20261224-1521` |
| 2 | 仓库（整目录） | `/sdcard/Download/BlueFishApps/memory_evolve-repo.bak-0.3.0-20261224-1521` |
| 3 | 安装缓存 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/cache/toolpkg/com.operit.memory_evolve-3c08a393.bak-0.3.0-20261224-1521` |
| 4 | 插件数据 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/plugin_data/space/com.operit.memory_evolve.bak-0.3.0-20261224-1521` |
| 5 | 已安装包文件 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/extensions/device/packages/com.operit.memory_evolve-0.1.0.toolpkg.bak-0.3.0-20261224-1521` |
| 6 | 插件配置目录 | `/sdcard/operit2/identities/identity-1796361732975-02abbcd1/extensions/device/plugins/configs/com.operit.memory_evolve.bak-0.3.0-20261224-1521` |

旧备份（0.2.0-20261224-1400 系列）一律保留。

## 二、回滚步骤

### 档位 A：只回退源码

```bash
R=/sdcard/Download/BlueFishApps/memory_evolve-repo
P=$R/plugins/packages/external/com.operit.memory_evolve
rm -rf "$P"
cp -a /sdcard/Download/BlueFishApps/memory_evolve-src.bak-0.3.0-20261224-1521/com.operit.memory_evolve "$P"
cd "$P" && tsc -p tsconfig.json
cd "$R" && python3 build_toolpkg.py
```

### 档位 B：连安装缓存与插件数据一起回退

把上表第 1~6 项备份目录改回原名（去掉 `.bak-0.3.0-20261224-1521` 后缀），重新导入 `com.operit.memory_evolve-0.2.0.toolpkg`，重启 Operit。

### 档位 C：只回退数据

```bash
D=/sdcard/operit2/identities/identity-1796361732975-02abbcd1/plugin_data/space/com.operit.memory_evolve
rm -rf "$D"
cp -a "$D.bak-0.3.0-20261224-1521" "$D"
```

---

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
