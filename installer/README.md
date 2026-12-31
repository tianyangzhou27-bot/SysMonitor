# Windows 安装包 / Windows installer

[发布页 / Release](https://github.com/tianyangzhou27-bot/SysMonitor/releases/tag/v0.1.0-acrylic)

在 Windows x64（Node.js 22.12 或更新版本）上，从仓库根目录构建。

Run from the repository root on Windows x64 with Node.js 22.12 or newer.

```powershell
npm ci --ignore-scripts
npx --no-install install-electron
npm run package:acrylic
```

构建会校验 0.1.0 源码、编译 C# 毛玻璃助手，并生成 `dist/acrylic-release/SysMonitor-0.1.0-acrylic-setup-x64.exe` 和校验文件 `SHA256SUMS.txt`。全套运行环境包含在安装包中。

安装副本使用 `SysMonitor Acrylic` 的应用名称和 `com.sysmonitor.acrylic` 的 Windows 应用标识。打包时只在临时应用副本中替换该标识，采集、界面和预加载代码沿用毛玻璃修复版。安装适用于当前用户，卸载保留应用数据。安装包未配置数字签名。

The build verifies the recovered source and compiles the C# acrylic helper. It writes a self-contained NSIS installer and SHA-256 checksum to `dist/acrylic-release/`. Only the staged copy gets the separate SysMonitor Acrylic identity. The Windows release workflow checks installation, Start menu registration and uninstall on a disposable runner before publishing.
