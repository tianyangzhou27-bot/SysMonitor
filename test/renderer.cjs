// Launch this isolated test entry via npm run test:ui. Never load out/main.
'use strict';
const { app, BrowserWindow, ipcMain, session } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const output = (...parts) => path.join(root, 'out', ...parts);
const errors = [];

for (const key of ['appData', 'userData', 'sessionData', 'crashDumps', 'logs', 'temp']) {
  const dir = path.join(root, 'out', '.ui-test', key);
  fs.mkdirSync(dir, { recursive: true });
  app.setPath(key, dir);
}

app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND');
app.on('window-all-closed', () => {});

function mockIPC() {
  const base = path.join(root, 'src/application/main/modules');
  const source = ['shared/cooling.js', 'main/settings.js']
    .map(file => fs.readFileSync(path.join(base, file), 'utf8')).join('\n');
  // Read defaults in memory. No SettingsStore or collectors are instantiated.
  const settings = vm.runInNewContext(source + '\nDEFAULT_SETTINGS');
  const replies = {
    'settings:get': settings,
    'metrics:get-latest': null,
    'win:is-maximized': false,
    'history:events': [],
    'history:series': [],
    'app:info': { name: 'SysMonitor', version: '0.1.0' }
  };
  for (const [name, value] of Object.entries(replies)) ipcMain.handle(name, () => value);
}

async function checkWindow(ses, taskbar) {
  const win = new BrowserWindow({
    width: taskbar ? 450 : 1400, height: taskbar ? 60 : 960,
    show: false, focusable: false, skipTaskbar: true,
    webPreferences: {
      session: ses, sandbox: true, nodeIntegration: false, contextIsolation: true,
      preload: output('preload', 'index.js'), backgroundThrottling: false
    }
  });
  const wc = win.webContents;
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', event => event.preventDefault());
  wc.on('preload-error', (_event, _file, error) => errors.push(String(error)));
  wc.on('console-message', details => {
    if (details.level === 'error' || details.level === 3) errors.push(details.message);
  });
  try {
    await win.loadFile(output('renderer', 'index.html'), taskbar ? { hash: '/taskbar' } : {});
    let state;
    for (let attempt = 0; attempt < 50; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 100));
      state = await wc.executeJavaScript("({" +
        "ready: document.readyState === 'complete' && !!document.styleSheets.length," +
        "bridge: !!window.api && typeof require === 'undefined'," +
        "taskbar: document.body.classList.contains('is-taskbar')," +
        "labels: ['CPU','GPU','内存'].every(x => document.getElementById('root').innerText.includes(x))" +
        "})");
      if (state.ready && state.labels && state.taskbar === taskbar) break;
    }
    assert.equal(win.isVisible(), false);
    assert.deepEqual(state, { ready: true, bridge: true, taskbar, labels: true });
    assert.deepEqual(errors, []);
    console.log(taskbar ? 'Taskbar passed.' : 'Dashboard passed.');
  } finally {
    win.destroy();
  }
}

function fail(error) {
  console.error(error);
  app.exit(1);
}

setTimeout(() => fail(Error('Renderer test timed out')), 25000).unref();
app.whenReady().then(async () => {
  mockIPC();
  const ses = session.fromPartition('renderer-test', { cache: false });
  const allowed = new Set(require('../src/application/build-map.json')
    .map(item => item.output).filter(file => file.startsWith('renderer/'))
    .map(file => pathToFileURL(output(file)).href));
  ses.webRequest.onBeforeRequest((request, reply) => {
    const cancel = !allowed.has(request.url.split('#')[0]);
    if (cancel) errors.push('Blocked unexpected renderer request');
    reply({ cancel });
  });
  ses.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  ses.setPermissionCheckHandler(() => false);
  await checkWindow(ses, false);
  await checkWindow(ses, true);
  app.exit(0);
}).catch(fail);
