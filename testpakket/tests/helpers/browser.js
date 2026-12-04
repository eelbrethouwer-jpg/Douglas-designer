// Gedeelde hulpfuncties voor de browsertests van het testpakket (Chromium via tools/browser-check.js, geen extra afhankelijkheden).
// WebKit/Safari wordt NIET getest: dit pakket draait alleen in Chromium (geen echte iPhone-/Safari-uitspraken).
'use strict';
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../../..');
const OUT = process.env.TESTPAKKET_OUT || path.join(ROOT, 'testpakket/uitvoer');
if (!process.env.CHROME_BIN) {
  for (const p of [process.env.CHROMIUM_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']) if (p && fs.existsSync(p)) { process.env.CHROME_BIN = p; break; }
}
const {launch, sleep} = require(path.join(ROOT, 'tools/browser-check.js'));

const MIME = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json'};
function serve() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.resolve(ROOT, rel);
    if (!file.startsWith(ROOT + path.sep) || /(^|[\\/])\.git([\\/]|$)/.test(rel) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('niet gevonden'); return; }
    res.writeHead(200, {'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store'});
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({server, url: `http://127.0.0.1:${server.address().port}/index.html`})));
}

const VIEWPORTS = {
  iphone: {width: 390, height: 844, deviceScaleFactor: 2, mobile: true},
  tablet: {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false},
  desktop: {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false}
};
async function open(viewport = 'desktop') {
  const vp = VIEWPORTS[viewport];
  const {server, url} = await serve();
  const b = await launch({mobile: vp.mobile});
  await b.send('Emulation.setDeviceMetricsOverride', vp);
  await b.send('Emulation.setTouchEmulationEnabled', {enabled: vp.mobile});
  const state = {b, url, viewport, vp, server, shots: []};
  state.close = async () => { await b.close(); await new Promise((r) => server.close(r)); };
  state.fresh = async () => { await b.goto(url); await b.eval('localStorage.clear()'); await b.goto(url); };
  state.reload = async () => { await b.goto(url); };
  state.shot = async (name) => { const file = path.join(OUT, 'screenshots', `${viewport}-${name}.png`); await b.shot(file); state.shots.push(file); return file; };
  return state;
}

const q = (sel) => JSON.stringify(sel);
const helpers = {
  active: (b) => b.eval(`(()=>{const ix=JSON.parse(localStorage.getItem('douglas-designer-projects-v1')||'null');return ix?JSON.parse(localStorage.getItem('douglas-designer-project-v1:'+ix.activeId)):null})()`),
  names: (b) => b.eval(`(()=>{const ix=JSON.parse(localStorage.getItem('douglas-designer-projects-v1')||'null');return ix?ix.items.map(i=>i.name):[]})()`),
  click: (b, sel) => b.eval(`(()=>{const e=document.querySelector(${q(sel)});if(!e)return false;e.click();return true})()`),
  visible: (b, sel) => b.eval(`(()=>{const e=document.querySelector(${q(sel)});return !!e&&e.getClientRects().length>0&&!e.classList.contains('hidden')})()`),
  text: (b, sel) => b.eval(`(document.querySelector(${q(sel)})||{}).textContent||''`),
  set: (b, sel, v) => b.eval(`(()=>{const e=document.querySelector(${q(sel)});e.value=${JSON.stringify(String(v))};e.dispatchEvent(new Event('change',{bubbles:true}));return true})()`),
  key: (b, k, extra = {}) => b.eval(`window.dispatchEvent(new KeyboardEvent('keydown',${JSON.stringify({key: k, bubbles: true, ...extra})}))`),
  rect: (b, sel) => b.eval(`(()=>{const r=document.querySelector(${q(sel)}).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,r:r.right,b:r.bottom}})()`),
  overflowX: (b) => b.eval('document.documentElement.scrollWidth-innerWidth'),
  frame: (b) => b.send('Page.captureScreenshot', {format: 'png'}).then((r) => r.data),
  waitFor: async (fn, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await fn()) return true; } catch (_) { /* opnieuw */ } await sleep(120); } return false; },
  sleep
};
module.exports = {open, helpers, ROOT, OUT, VIEWPORTS, sleep, tmpdir: () => fs.mkdtempSync(path.join(os.tmpdir(), 'dd-tp-'))};
