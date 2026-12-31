'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');
const { assemble, verify } = require('../scripts/build.cjs');
const read = file => fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');

test('both source variants reproduce the recorded runtime files', () => {
  verify(false);
  verify(true);
});

test('PresentMon parsing, stutter counts and idle frame expiry', () => {
  const code = read('application/main/modules/main/frametime/stats.js');
  const { makeRowParser, FrameAggregator } = vm.runInNewContext(
    code + '\n({ makeRowParser, FrameAggregator })'
  );
  const parser = makeRowParser('Application,ProcessID,MsBetweenDisplayChange,MsBetweenPresents');
  assert.equal(parser('game.exe,7,NA,10').ms, 10);
  assert.equal(parser('game.exe,7,12,10').ms, 12);
  assert.equal(parser('game.exe,0,12,10'), null);
  assert.equal(makeRowParser('Application,ProcessID'), null);
  const frames = new FrameAggregator();
  for (let i = 0; i < 99; i++) frames.add(7, 'game.exe', 10, 10 * i);
  frames.add(7, 'game.exe', 50, 990);
  frames.add(7, 'game.exe', NaN, 991);
  const stats = frames.stats(7, 999);
  assert.equal(stats.p99Ms, 10);
  assert.equal(stats.low1Fps, 20);
  assert.equal(stats.stutters10s, 1);
  assert.equal(frames.isActive(7, 2000), false);
  frames.prune(62000, 7);
  assert.equal(frames.stats(7, 62000), null);
});

test('preload forwards metrics and detaches the subscription', () => {
  const ipcRenderer = new EventEmitter();
  let api;
  const contextBridge = { exposeInMainWorld(name, value) {
    assert.equal(name, 'api');
    api = value;
  }};
  const preload = assemble().get('out/preload/index.js').toString('utf8');
  vm.runInNewContext(preload, { require(name) {
    assert.equal(name, 'electron');
    return { ipcRenderer, contextBridge };
  }});
  const received = [];
  const off = api.metrics.onSnapshot(snapshot => received.push(snapshot));
  ipcRenderer.emit('metrics:snapshot', {}, { cpu: 15 });
  off();
  ipcRenderer.emit('metrics:snapshot', {}, { cpu: 40 });
  assert.deepEqual(received, [{ cpu: 15 }]);
  assert.equal(ipcRenderer.listenerCount('metrics:snapshot'), 0);
});

test('acrylic helper receives the window handle and stops on close', () => {
  const win = new EventEmitter();
  const helper = new EventEmitter();
  const writes = [];
  let ended = false, killed = false, minimized = false, starts = 0;
  helper.stdin = { write: data => writes.push(data), end: () => { ended = true; } };
  helper.kill = () => { killed = true; };
  Object.assign(win, {
    hookWindowMessage() {}, isDestroyed: () => false, isVisible: () => true,
    isMinimized: () => minimized, getNativeWindowHandle: () => Buffer.from([19, 0, 0, 0])
  });
  const timers = new Set();
  const attach = vm.runInNewContext(read('acrylic/mainWindow.js') + '\nattachAcrylicKeepAlive', {
    process: { platform: 'win32' }, path,
    electron: { app: { isPackaged: false, getAppPath: () => 'example' } },
    child_process: { spawn(file) {
      assert.equal(file, path.join('example', 'resources', 'acrylic-keep.exe'));
      starts++;
      return helper;
    }},
    setTimeout(fn) { timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); }
  });
  attach(win);
  win.emit('blur');
  minimized = true;
  win.emit('blur');
  assert.equal(starts, 1);
  assert.deepEqual(writes, ['19\n']);
  win.emit('closed');
  assert.equal(timers.size, 0);
  assert.ok(ended && killed);
});
