# SysMonitor 0.1.0

[简体中文](README.zh-CN.md) · [Source guide](src/README.md) · [Features](docs/FEATURES.md) · [Privacy and permissions](docs/PERMISSIONS_AND_PRIVACY.md)

**[Windows x64 installer](https://github.com/tianyangzhou27-bot/SysMonitor/releases/tag/v0.1.0-acrylic)** · [Rebuild the installer](installer/README.md)

SysMonitor displays Windows hardware load, network activity, frame times and performance history in a Chinese-language dashboard and taskbar overlay. It also provides alerts, CSV export and optional sensor integration.

This branch reconstructs the **0.1.0 Windows archive** and its **acrylic window fix**. Use [main](https://github.com/tianyangzhou27-bot/SysMonitor/tree/main) for the newer feature set. The archive predates the local-only switch, Telegram integration and separate process manager on that branch.

## Requirements and run

Use Windows x64, Node.js 22.12+ and npm. From a source ZIP, extract the entire directory and open PowerShell there. To use Git, select this branch explicitly.

```powershell
git clone --branch recovery-0.1.0 --single-branch https://github.com/tianyangzhou27-bot/SysMonitor.git SysMonitor-recovery
cd SysMonitor-recovery
```

You can rebuild the JavaScript and run the offline tests with Node alone. No monitoring process starts during these checks.

```powershell
node scripts/build.cjs
node --test test/recovery.test.cjs
```

To launch the desktop application, install dependencies and the matching Electron runtime. The first two steps require internet access.

```powershell
npm ci
npx --no-install install-electron
npm run build
npm start
```

| Build | Command | Result |
| --- | --- | --- |
| Archive | `npm run build` | Original five application files in `out/` |
| Acrylic fix | `npm run build:acrylic` | Same UI with an alternate main window module and a compiled `resources/acrylic-keep.exe` |

Run `npm start` after choosing a build. The second target requires the Windows x64 .NET Framework compiler. Rebuilding the archive leaves the helper unused. Both builds write inside this checkout. The development product name is `SysMonitor Recovery` so Electron uses a separate default data directory. Avoid running two copies against the same hardware controls.

## Before launching

- **Network access is automatic.** This snapshot checks public IP and connectivity. Starting a speed test can transfer substantial data. Read the [network and permissions guide](docs/PERMISSIONS_AND_PRIVACY.md).
- History is stored in local SQLite by default. Closing the main window normally minimizes to the tray. Use the tray menu to quit.
- Frame monitoring uses the bundled Intel PresentMon. Additional temperature readings and fan controls use an optional local LibreHardwareMonitor service. Hardware support and permissions vary.

## Source and license

The [source tree](src/) contains 83 application regions, the shared runtime and vendor code, HTML, CSS and the optional C# helper. The archive preserved generated JavaScript and module markers. Original TypeScript types, JSX and the frontend development configuration were unavailable. See [how the files were recovered and verified](src/README.md) before editing.

SysMonitor application code uses the existing [MIT License](LICENSE). Third-party software keeps its own terms. See [notices](THIRD_PARTY_NOTICES.md) and [bundled JavaScript licenses](THIRD_PARTY_LICENSES.txt).
