'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { Arch, Platform, build } = require('electron-builder');
const manifest = require('../src/application/build-map.json');
const pkg = require('../package.json');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const output = path.join(dist, 'acrylic-release');
const electronDist = path.join(root, 'node_modules/electron/dist');
const appId = 'com.sysmonitor.acrylic';
const productName = 'SysMonitor Acrylic';
const executableName = 'SysMonitor-Acrylic';
const installerName = 'SysMonitor-' + pkg.version + '-acrylic-setup-x64.exe';
const notices = ['LICENSE', 'THIRD_PARTY_LICENSES.txt', 'THIRD_PARTY_NOTICES.md'];
const resources = [
  'acrylic-keep.exe', 'gpu-nvapi.ps1', 'net-info.ps1', 'pdh-sampler.ps1', 'icon.png'
].map(file => ({ from: 'resources/' + file, to: file }));
resources.push(
  { from: 'vendor/PresentMon/PresentMon.exe', to: 'PresentMon.exe' },
  { from: 'vendor/PresentMon/LICENSE.txt', to: 'PresentMon-LICENSE.txt' },
  { from: 'node_modules/systeminformation/LICENSE', to: 'systeminformation-LICENSE.txt' }
);

function stageApp(stage) {
  const app = {
    name: 'sysmonitor-acrylic', productName, version: pkg.version, main: pkg.main,
    description: 'SysMonitor 0.1.0 for Windows with the acrylic window fix',
    author: 'SysMonitor contributors', license: pkg.license, private: true,
    dependencies: pkg.dependencies
  };
  fs.writeFileSync(path.join(stage, 'package.json'), JSON.stringify(app, null, 2) + '\n');
  const dependency = path.join('node_modules', 'systeminformation');
  fs.cpSync(path.join(root, dependency), path.join(stage, dependency), { recursive: true });
  for (const file of notices) fs.copyFileSync(path.join(root, file), path.join(stage, file));

  for (const { output } of manifest) {
    const file = path.join('out', output);
    const destination = path.join(stage, file);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    if (output === 'main/index.js') {
      const source = fs.readFileSync(path.join(root, file), 'utf8');
      const oldId = 'setAppUserModelId("com.sysmonitor.desktop")';
      assert.equal(source.split(oldId).length, 2, 'Expected one original Windows app ID');
      fs.writeFileSync(destination, source.replace(oldId, 'setAppUserModelId("' + appId + '")'));
    } else {
      fs.copyFileSync(path.join(root, file), destination);
    }
  }
}

async function verifyPackage(stage) {
  const { extractFile } = await import('@electron/asar');
  const unpacked = path.join(output, 'win-unpacked');
  const bundle = path.join(unpacked, 'resources/app.asar');
  const packaged = JSON.parse(extractFile(bundle, 'package.json'));
  assert.equal(packaged.productName, productName);
  assert.equal(packaged.main, pkg.main);
  assert.equal(packaged.version, pkg.version);
  for (const { output } of manifest) {
    const file = path.join('out', output);
    assert.deepEqual(extractFile(bundle, file), fs.readFileSync(path.join(stage, file)), file);
  }
  for (const file of notices) {
    assert.deepEqual(extractFile(bundle, file), fs.readFileSync(path.join(root, file)), file);
  }
  const dependency = JSON.parse(extractFile(bundle, path.join('node_modules', 'systeminformation', 'package.json')));
  assert.equal(dependency.version, pkg.dependencies.systeminformation);
  for (const { from, to } of resources) {
    assert.deepEqual(
      fs.readFileSync(path.join(unpacked, 'resources', to)),
      fs.readFileSync(path.join(root, from)),
      to
    );
  }
  assert(fs.statSync(path.join(unpacked, executableName + '.exe')).isFile());
  for (const license of ['LICENSE.electron.txt', 'LICENSES.chromium.html']) {
    assert(fs.statSync(path.join(unpacked, license)).size > 0, license);
  }
}

async function main() {
  assert.equal(process.platform, 'win32', 'Run the Windows installer build on Windows x64');
  assert.equal(process.arch, 'x64', 'Run the Windows installer build with Node.js x64');
  const version = fs.readFileSync(path.join(electronDist, 'version'), 'utf8').trim();
  assert.equal(version, pkg.devDependencies.electron, 'Install the pinned Electron runtime first');
  execFileSync(process.execPath, ['scripts/build.cjs', '--check'], { cwd: root, stdio: 'inherit' });
  execFileSync(process.execPath, ['scripts/build.cjs', '--acrylic'], { cwd: root, stdio: 'inherit' });
  fs.mkdirSync(dist, { recursive: true });
  const stage = fs.mkdtempSync(path.join(dist, 'acrylic-app-'));
  stageApp(stage);

  await build({
    projectDir: root,
    publish: 'never',
    targets: Platform.WINDOWS.createTarget('nsis', Arch.x64),
    config: {
      appId,
      productName,
      electronVersion: version,
      electronDist,
      directories: { app: stage, output },
      files: ['out/**', 'package.json', ...notices],
      extraResources: resources,
      npmRebuild: false,
      publish: null,
      win: {
        executableName, icon: 'resources/icon.png', signExecutable: false,
        requestedExecutionLevel: 'asInvoker'
      },
      nsis: {
        artifactName: installerName, oneClick: true, perMachine: false,
        allowElevation: false, packElevateHelper: false, runAfterFinish: false,
        createDesktopShortcut: false, createStartMenuShortcut: true,
        shortcutName: productName, deleteAppDataOnUninstall: false,
        differentialPackage: false
      }
    }
  });

  await verifyPackage(stage);
  const installer = path.join(output, installerName);
  const hash = createHash('sha256');
  for await (const bytes of fs.createReadStream(installer)) hash.update(bytes);
  fs.writeFileSync(path.join(output, 'SHA256SUMS.txt'), hash.digest('hex') + '  ' + installerName + '\n');
  console.log('Verified installer payload: ' + installer);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
