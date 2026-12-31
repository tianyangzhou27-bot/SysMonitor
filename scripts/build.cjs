'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const recipe = require('../src/application/build-map.json');
const reference = require('../src/sha256.json');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'src/application');
const windowModule = 'main/modules/main/windows/mainWindow.js';

function assemble(acrylic = false) {
  const files = new Map();
  for (const { output, inputs } of recipe) {
    const parts = inputs.map(input => fs.readFileSync(
      acrylic && input === windowModule
        ? path.join(root, 'src/acrylic/mainWindow.js')
        : path.join(source, input)
    ));
    const bytes = Buffer.concat(parts);
    if (output.endsWith('.js')) {
      const type = output.startsWith('renderer/') ? 'module' : 'commonjs';
      execFileSync(process.execPath, ['--input-type=' + type, '--check'], { input: bytes });
    }
    files.set('out/' + output, bytes);
  }
  return files;
}

function verify(acrylic) {
  const files = assemble(acrylic);
  const expected = { ...reference.files };
  if (acrylic) expected['out/main/index.js'] = reference.acrylic['out/main/index.js'];
  const outputs = Object.keys(expected).filter(file => file.startsWith('out/'));
  if (files.size !== outputs.length || outputs.some(file => !files.has(file))) {
    throw Error('Build output list differs from the recorded manifest');
  }
  for (const [file, hash] of Object.entries(expected)) {
    const content = files.get(file) ?? fs.readFileSync(path.join(root, file));
    if (createHash('sha256').update(content).digest('hex') !== hash) {
      throw Error('SHA-256 differs from recovery baseline for ' + file);
    }
  }
  console.log((acrylic ? 'Acrylic' : 'Archive') + ': verified ' + files.size +
    ' assembled files and ' + (Object.keys(expected).length - files.size) + ' shared resources.');
}

function compileHelper() {
  if (process.platform !== 'win32') throw Error('The acrylic helper requires Windows x64.');
  const csc = path.join(process.env.WINDIR, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
  execFileSync(csc, [
    '/nologo', '/target:winexe', '/platform:x64', '/optimize+',
    '/out:' + path.join(root, 'resources', 'acrylic-keep.exe'),
    path.join(root, 'src', 'acrylic', 'acrylic-keep.cs')
  ], { cwd: root, stdio: 'inherit' });
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && !['--check', '--acrylic'].includes(args[0]))) {
    throw Error('Usage: node scripts/build.cjs [--check | --acrylic]');
  }
  if (args[0] === '--check') {
    verify(false);
    verify(true);
  } else {
    const acrylic = args[0] === '--acrylic';
    const files = assemble(acrylic);
    if (acrylic) compileHelper();
    for (const [file, content] of files) {
      const dest = path.join(root, file);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, content);
    }
    console.log('Built ' + (acrylic ? 'acrylic' : 'archive') + ' variant in out/.');
  }
}

module.exports = { assemble, verify };
