# 还原源码与校验 / Recovered source

[中文首页](../README.zh-CN.md) · [English overview](../README.md) · [SHA-256](sha256.json)

## 代码入口 / Entry points

| 目录或文件 | 用途 / Purpose |
| --- | --- |
| [主进程](application/main/modules/main/) | 采集、历史、告警和窗口 / Collectors, history, alerts and windows |
| [预加载](application/preload/modules/preload/index.js) | 隔离的 IPC 接口 / Isolated IPC bridge |
| [界面](application/renderer/modules/renderer/) | React 组件、钩子和布局 / React components, hooks and layout |
| [页面及样式](application/files/renderer/) | HTML and CSS |
| [毛玻璃修复](acrylic/) | 替代的主窗口模块及 C# 助手 / Alternate window module and C# helper |
| [构建清单](application/build-map.json) | 5 个输出文件的拼接次序 / Input order for the five outputs |
| [配套资源](../resources/) | PowerShell 采集脚本和图标 / PowerShell collectors and icon |

## 如何修改

在 `application/` 中编辑对应文件，再运行 `npm run build`。修复版请编辑 [acrylic/mainWindow.js](acrylic/mainWindow.js) 并运行 `npm run build:acrylic`。该版本用这个文件替换 [原版主窗口模块](application/main/modules/main/windows/mainWindow.js)。其余模块共用。两个版本均会重新生成 `out/`。

原包使用 Rolldown 的区域注释标明模块路径。还原时按这些边界切分了 83 个业务代码片段，同时保留第三方代码、运行时以及片段间的连接代码。每个包内的片段共享作用域，需按清单顺序组装。原始类型信息、JSX、部分变量名及开发配置已在构建中丢失。仓库的 npm 锁文件用于当前运行环境。

## 验证范围

- 压缩包中 5 个应用文件和 6 个资源的字节与历史提交 [9e78e22](https://github.com/tianyangzhou27-bot/SysMonitor/tree/9e78e225b8683313a09facb5b524688ddb241e4b) 一致。原包和修复版的 ASAR 中各有 31 个文件，只有主进程入口内容不同。
- `npm run check` 在内存中组装两套应用，检查 JavaScript 语法并核对 5 个应用文件和 6 个共用资源的 SHA-256。修改业务代码后，对应的原始哈希校验会失败，正常构建仍可执行。
- `npm test` 还用模拟输入检查帧率统计、IPC 退订和助手的启动及关闭过程，不接触实际硬件。
- 安装 Electron 并构建后，运行 `npm run test:ui`。它会在隐藏窗口中加载主面板和任务栏，模拟 IPC 并拦截外部请求。它不加载应用主进程。
- 找回的 C# 助手源码经 Windows x64 .NET Framework 编译器复编。唯一有方法体的 Main 包含 152 字节 IL，和修复版助手一致。两个可执行文件的差别仅为 PE 时间戳及模块标识 MVID。清单中的助手哈希来自参考程序，重新编译时会变化。
- 校验目标限于应用文件及列出的资源。未重建原始安装包、签名或完整的 Electron 发行目录。真实硬件、驱动、风扇和外部服务的行为需要在目标环境单独验证。

## Editing and verification

Edit the matching source under `application/`, then run `npm run build`. For the acrylic variant edit [acrylic/mainWindow.js](acrylic/mainWindow.js) instead of the [archive window module](application/main/modules/main/windows/mainWindow.js) and run `npm run build:acrylic`. The two variants share the remaining sources and write to the same `out/` directory.

Rolldown region markers identified 83 application sections. They share scope within each bundle. The build joins them with vendor code and scaffolding in manifest order. The recovered JavaScript retains compiled React calls and generated names. The npm lockfile covers this runtime setup. The original frontend lockfile, TypeScript types and JSX were unavailable.

The five archive outputs and six shared resources matched [9e78e22](https://github.com/tianyangzhou27-bot/SysMonitor/tree/9e78e225b8683313a09facb5b524688ddb241e4b) byte for byte. Of the 31 files inside each ASAR, only the main-process entry changed. Run `npm run check` to assemble both variants in memory, check syntax and compare hashes against the recovered files. Edits can intentionally break baseline checks without blocking a regular build. Run `npm test` for additional tests with simulated inputs.

After installing Electron and building the app, use `npm run test:ui` for a hidden-window check of both the dashboard and taskbar. It mocks IPC and blocks external requests without starting the monitoring process.

The recovered C# helper compiled with the x64 .NET Framework compiler. Its only managed method body, Main, matched all 152 bytes of IL in the reference helper. Only the PE timestamp and module ID differed. The executable hash in the manifest identifies the reference file. These checks cover the application files and selected resources. A complete installer, code signing and real hardware behavior remain outside this validation.
