# SysMonitor 0.1.0

[English](README.md) · [源码与校验](src/README.md) · [功能指南](docs/FEATURES.zh-CN.md) · [权限与隐私](docs/PERMISSIONS_AND_PRIVACY.zh-CN.md)

**[下载 Windows x64 安装包](https://github.com/tianyangzhou27-bot/SysMonitor/releases/tag/v0.1.0-acrylic)** · [安装包构建说明](installer/README.md)

SysMonitor 是一款中文 Windows 桌面监控工具，可在主窗口和任务栏查看硬件负载、网络、帧时间和性能历史，支持阈值告警与 CSV 导出。

这个分支保留 **0.1.0 原始压缩包** 和 **窗口毛玻璃修复版**。需要仅本地模式、Telegram 提醒或独立进程管理窗口时，请查看 [main 分支](https://github.com/tianyangzhou27-bot/SysMonitor/tree/main)。这些功能不在本次还原的版本中。

## 系统要求与运行方法

桌面程序面向 64 位 Windows。请使用 Node.js 22.12 或更高版本和 npm。下载源码 ZIP 后，解压整个文件夹，在根目录打开 PowerShell。通过 Git 获取时，请指定分支。

```powershell
git clone --branch recovery-0.1.0 --single-branch https://github.com/tianyangzhou27-bot/SysMonitor.git SysMonitor-recovery
cd SysMonitor-recovery
```

**只想核对源码时**，以下两条命令仅需 Node.js，可以离线执行。它们不会启动监控程序。

```powershell
node scripts/build.cjs
node --test test/recovery.test.cjs
```

**需要运行界面时**，执行以下命令。前两步联网下载依赖和 Electron 运行环境。

```powershell
npm ci
npx --no-install install-electron
npm run build
npm start
```

| 版本 | 构建命令 | 生成内容 |
| --- | --- | --- |
| 压缩包原版 | `npm run build` | 在 `out/` 生成原包的 5 个应用文件 |
| 毛玻璃修复版 | `npm run build:acrylic` | 替换主窗口模块，并将 C# 助手编译到 `resources/acrylic-keep.exe` |

切换版本后执行 `npm start`。修复版需要 Windows x64 的 .NET Framework 编译器。重新构建原版后，程序不会调用之前生成的助手。构建只写入当前工程。开发版使用单独的产品名 `SysMonitor Recovery`，以便 Electron 默认将设置、缓存和历史记录保存在独立目录。请避免同时用两个实例控制同一套硬件。

## 启动前须知

- **本版默认联网**，会查询公网 IP、检测网络连通性。测速需要手动开始，可能消耗较多流量。详见[联网行为和权限](docs/PERMISSIONS_AND_PRIVACY.zh-CN.md)。
- 监控历史默认保存在本地 SQLite 数据库。关闭窗口通常会隐藏到托盘，可从托盘菜单完全退出。
- 帧率监控使用随附的 Intel PresentMon。更多温度传感器和风扇控制可选用本机 LibreHardwareMonitor 服务，具体可用性取决于硬件与权限。

## 源码与许可

[源码目录](src/) 含 83 个业务代码片段、运行时及第三方代码、HTML、CSS 和可选的 C# 助手。原包保留了生成后的 JavaScript 和模块路径，未包含完整的 TypeScript 类型、JSX 和前端开发配置。编辑前请阅读[还原与验证说明](src/README.md)。

SysMonitor 应用代码沿用仓库的 [MIT 许可证](LICENSE)。第三方组件各自保留原许可，详见[组件说明](THIRD_PARTY_NOTICES.md)和[内嵌 JavaScript 许可](THIRD_PARTY_LICENSES.txt)。
