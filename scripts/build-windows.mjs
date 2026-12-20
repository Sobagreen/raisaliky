import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync, copyFileSync, rmSync, chmodSync, openSync, readSync, writeSync, closeSync, fstatSync, ftruncateSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('..', import.meta.url));
const temp = mkdtempSync(path.join(tmpdir(), 'khet-windows-'));
const output = path.join(root, 'release', 'Khet-Windows-x64.exe');
const staging = path.join(temp, 'Khet-Windows-x64.exe');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npmCli = process.env.npm_execpath;
const postject = path.join(root, 'node_modules', 'postject', 'dist', 'cli.js');
const version = process.versions.node;

function run(command, args, extra = {}) {
  execFileSync(command, args, { cwd: root, stdio: 'inherit', ...extra });
}

function runNpm(args) {
  if (npmCli) run(process.execPath, [npmCli, ...args]);
  else run(npm, args, { shell: process.platform === 'win32' });
}

try {
  if (!version.startsWith('22.')) throw new Error(`Use Node.js 22 LTS for this build (current: ${version}).`);
  process.env.KHET_PACKAGE_BUILD = '1';
  runNpm(['run', 'build']);
  const manifest = Object.create(null);
  const chunks = [];
  let offset = 0;
  function addDirectory(directory, prefix = '') {
    for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const diskPath = path.join(directory, entry.name);
      const key = `${prefix}/${entry.name}`;
      if (entry.isDirectory()) addDirectory(diskPath, key);
      else if (entry.isFile()) {
        const bytes = gzipSync(readFileSync(diskPath), { level: 9 });
        manifest[key] = { offset, length: bytes.length };
        chunks.push(bytes);
        offset += bytes.length;
      }
    }
  }
  addDirectory(path.join(root, 'dist'));
  const dataPath = path.join(temp, 'contents.bin');
  const manifestPath = path.join(temp, 'manifest.json');
  writeFileSync(dataPath, Buffer.concat(chunks));
  writeFileSync(manifestPath, JSON.stringify(manifest));
  const blob = path.join(temp, 'khet.blob');
  const configPath = path.join(temp, 'sea.json');
  writeFileSync(configPath, JSON.stringify({
    main: path.join(root, 'desktop', 'windows-entry.cjs'), output: blob,
    disableExperimentalSEAWarning: true, useSnapshot: false, useCodeCache: false,
    assets: { manifest: manifestPath, contents: dataPath },
  }));
  run(process.execPath, ['--experimental-sea-config', configPath]);

  let runtime;
  if (process.platform === 'win32' && process.arch === 'x64') runtime = process.execPath;
  else {
    // npm verifies the registry integrity of the exact matching official runtime.
    runNpm(['pack', `node-win-x64@${version}`, '--pack-destination', temp]);
    const tarball = path.join(temp, `node-win-x64-${version}.tgz`);
    run('tar', ['-xzf', tarball, '-C', temp]);
    runtime = path.join(temp, 'package', 'bin', 'node.exe');
  }
  mkdirSync(path.dirname(output), { recursive: true });
  copyFileSync(runtime, staging);
  chmodSync(staging, 0o755);
  // The official runtime is signed. Injecting a SEA invalidates that signature;
  // remove its certificate directory first so Windows sees an unsigned binary,
  // not a misleading/corrupt signature. The certificate is normally at EOF.
  const fd = openSync(staging, 'r+');
  try {
    const header = Buffer.alloc(4096);
    readSync(fd, header, 0, header.length, 0);
    const pe = header.readUInt32LE(0x3c);
    if (header.toString('ascii', pe, pe + 4) !== 'PE\0\0') throw new Error('Invalid Windows PE runtime');
    const optional = pe + 24;
    const magic = header.readUInt16LE(optional);
    if (magic !== 0x20b) throw new Error('Expected a Windows x64 runtime');
    const certDirectory = optional + 112 + 4 * 8;
    const certOffset = header.readUInt32LE(certDirectory);
    const certSize = header.readUInt32LE(certDirectory + 4);
    writeSync(fd, Buffer.alloc(8), 0, 8, certDirectory);
    if (certOffset && certSize && certOffset + certSize === fstatSync(fd).size) ftruncateSync(fd, certOffset);
  } finally { closeSync(fd); }
  run(process.execPath, [postject, staging, 'NODE_SEA_BLOB', blob,
    '--sentinel-fuse', 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2']);
  copyFileSync(staging, output);
  console.log(`\nWindows x64 executable: ${output}`);
  console.log('Portable, unsigned, starts a local server and opens the default browser.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  rmSync(temp, { recursive: true, force: true });
}
