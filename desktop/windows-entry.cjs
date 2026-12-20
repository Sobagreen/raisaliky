'use strict';

// Embedded, read-only HTTP server. All resources come from the executable;
// requests never map to the user's filesystem and never leave the loopback interface.
const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');
const sea = require('node:sea');

const manifest = JSON.parse(sea.getAsset('manifest', 'utf8'));
const contents = Buffer.from(sea.getAsset('contents'));
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary', '.blend': 'application/octet-stream', '.py': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.woff2': 'font/woff2',
};

function handleRequest(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end();
    return;
  }
  let name;
  try {
    name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400); res.end('Bad request'); return;
  }
  if (name === '/') name = '/index.html';
  const entry = Object.hasOwn(manifest, name) ? manifest[name] : null;
  if (!entry) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found'); return; }
  const compressed = contents.subarray(entry.offset, entry.offset + entry.length);
  const headers = {
    'Content-Type': types[path.extname(name).toLowerCase()] || 'application/octet-stream',
    'Content-Encoding': 'gzip',
    'Content-Length': compressed.length,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-cache',
    'Cross-Origin-Resource-Policy': 'same-origin',
  };
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : compressed);
}

const server = http.createServer(handleRequest);
server.on('error', (error) => {
  console.error('Could not start Khet local server:', error.message);
  process.exitCode = 1;
});
server.listen(0, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${server.address().port}/`;
  console.log(`KHET JUNGLE PROTOCOL\n\nGame: ${url}\nThe game is running locally. Close this window or press Ctrl+C to stop.\n`);
  if (process.platform === 'win32' && process.env.KHET_NO_BROWSER !== '1') {
    // This URL is generated locally and contains no user input.
    const child = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], {
      detached: true, windowsHide: true, stdio: 'ignore',
    });
    child.on('error', () => console.error(`Open this address manually: ${url}`));
    child.unref();
  }
});
