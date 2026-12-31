//#region src/main/windows/mainWindow.ts
var registered = false;
function registerWindowIpc() {
	if (registered) return;
	registered = true;
	const fromEvent = (e) => electron.BrowserWindow.fromWebContents(e.sender);
	electron.ipcMain.on(IPC.winMinimize, (e) => fromEvent(e)?.minimize());
	electron.ipcMain.on(IPC.winToggleMaximize, (e) => {
		const w = fromEvent(e);
		if (!w) return;
		if (w.isMaximized()) w.unmaximize();
		else w.maximize();
	});
	electron.ipcMain.on(IPC.winClose, (e) => fromEvent(e)?.close());
	electron.ipcMain.handle(IPC.winIsMaximized, (e) => fromEvent(e)?.isMaximized() ?? false);
}
function attachAcrylicKeepAlive(win) {
	if (process.platform !== "win32") return;
	const exePath = electron.app.isPackaged ? (0, path.join)(process.resourcesPath, "acrylic-keep.exe") : (0, path.join)(electron.app.getAppPath(), "resources", "acrylic-keep.exe");
	let helper = null;
	let timer = null;
	let disabled = false;
	const ensureHelper = () => {
		if (disabled || win.isDestroyed()) return null;
		if (helper && !helper.killed && helper.stdin && !helper.stdin.destroyed) return helper;
		try {
			const p = (0, child_process.spawn)(exePath, [], {
				stdio: ["pipe", "ignore", "ignore"],
				windowsHide: true
			});
			p.on("error", () => {
				disabled = true;
				if (helper === p) helper = null;
			});
			p.on("exit", () => {
				if (helper === p) helper = null;
			});
			helper = p;
			return helper;
		} catch {
			disabled = true;
			return null;
		}
	};
	const readHwnd = () => {
		const buf = win.getNativeWindowHandle();
		return buf.length >= 8 ? buf.readBigUInt64LE(0).toString() : String(buf.readUInt32LE(0));
	};
	const sendKeep = () => {
		if (win.isDestroyed() || !win.isVisible() || win.isMinimized()) return;
		const p = ensureHelper();
		if (!p || !p.stdin || p.stdin.destroyed) return;
		try {
			p.stdin.write(readHwnd() + "\n");
		} catch {}
	};
	const scheduleKeep = () => {
		sendKeep();
		if (timer) clearTimeout(timer);
		timer = setTimeout(() => {
			timer = null;
			sendKeep();
		}, 35);
	};
	try {
		win.hookWindowMessage(134, (wParam) => {
			const active = wParam.length >= 4 ? wParam.readUInt32LE(0) : 0;
			if (active === 0) sendKeep();
		});
	} catch {}
	win.on("blur", scheduleKeep);
	win.on("show", () => {
		ensureHelper();
		if (!win.isFocused()) scheduleKeep();
	});
	win.on("restore", () => {
		if (!win.isFocused()) scheduleKeep();
	});
	win.on("unmaximize", () => {
		if (!win.isFocused()) scheduleKeep();
	});
	win.on("closed", () => {
		if (timer) {
			clearTimeout(timer);
			timer = null;
		}
		if (helper && !helper.killed) {
			try { helper.stdin?.end(); } catch {}
			try { helper.kill(); } catch {}
		}
		helper = null;
	});
}
function createMainWindow(opts) {
	registerWindowIpc();
	const win = new electron.BrowserWindow({
		width: 1180,
		height: 780,
		minWidth: 860,
		minHeight: 600,
		show: false,
		frame: false,
		icon: opts.icon,
		backgroundColor: "#00000000",
		backgroundMaterial: "acrylic",
		title: "SysMonitor",
		webPreferences: {
			preload: (0, path.join)(__dirname, "../preload/index.js"),
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: true
		}
	});
	attachAcrylicKeepAlive(win);
	win.once("ready-to-show", () => {
		if (!opts.startHidden) win.show();
	});
	win.on("close", (e) => {
		if (!opts.isQuitting() && opts.closeToTray()) {
			e.preventDefault();
			win.hide();
		}
	});
	const notifyMaximized = () => win.webContents.send(IPC.winMaximizedChanged, win.isMaximized());
	win.on("maximize", notifyMaximized);
	win.on("unmaximize", notifyMaximized);
	win.webContents.setWindowOpenHandler(({ url }) => {
		if (url.startsWith("https://")) electron.shell.openExternal(url);
		return { action: "deny" };
	});
	win.webContents.on("will-navigate", (e, url) => {
		if (url !== win.webContents.getURL()) e.preventDefault();
	});
	if (process.env["ELECTRON_RENDERER_URL"]) win.loadURL(process.env["ELECTRON_RENDERER_URL"]);
	else win.loadFile((0, path.join)(__dirname, "../renderer/index.html"));
	return win;
}
//#endregion
