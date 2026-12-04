// Start een tijdelijke statische server op een vrije poort en draait de BESTAANDE tools/e2e.js (niet gedupliceerd).
// Schrijft een samenvattingsregel "N geslaagd, M mislukt" zodat de runner het resultaat kan lezen. Exit 1 bij een mislukte controle.
'use strict';
const {spawn} = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const os = require('node:os');
const ROOT = path.resolve(__dirname, '../..');
if (!process.env.CHROME_BIN) for (const p of ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']) if (fs.existsSync(p)) { process.env.CHROME_BIN = p; break; }
const MIME = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png'};
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
  const f = path.resolve(ROOT, rel);
  if (!f.startsWith(ROOT + path.sep) || /(^|[\\/])\.git([\\/]|$)/.test(rel) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, {'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store'});
  fs.createReadStream(f).pipe(res);
});
server.listen(0, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  const out = path.join(process.env.TMPDIR || os.tmpdir(), 'douglas-e2e-shots');
  const child = spawn(process.execPath, [path.join(ROOT, 'tools/e2e.js'), '--url', url, '--out', out], {cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe']});
  let text = '';
  child.stdout.on('data', (d) => { text += d; process.stdout.write(d); });
  child.stderr.on('data', (d) => { text += d; process.stderr.write(d); });
  child.on('close', (code) => {
    server.close();
    const pass = (text.match(/^\s*PASS /gm) || []).length, fail = (text.match(/^\s*FAIL /gm) || []).length;
    console.log(`\n${pass} geslaagd, ${fail} mislukt (tools/e2e.js, afsluitcode ${code})`);
    process.exit(code === 0 && fail === 0 ? 0 : 1);
  });
});
