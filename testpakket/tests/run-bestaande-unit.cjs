// Draait de BESTAANDE suite `node --test tests/*.test.js` (niet gedupliceerd). Zet CHROME_BIN zodat de bestaande browsertests
// daarin niet worden overgeslagen; zonder Chrome faalt deze wrapper expliciet (liever rood dan stil overgeslagen).
'use strict';
const {spawn} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '../..');
if (!process.env.CHROME_BIN) for (const p of ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']) if (fs.existsSync(p)) { process.env.CHROME_BIN = p; break; }
if (!process.env.CHROME_BIN) { console.error('Geen Chrome/Chromium gevonden: bestaande browsertests zouden worden overgeslagen'); process.exit(2); }
const files = fs.readdirSync(path.join(ROOT, 'tests')).filter((f) => f.endsWith('.test.js')).sort().map((f) => path.join('tests', f));
const child = spawn(process.execPath, ['--test', ...files], {cwd: ROOT, stdio: 'inherit'});
child.on('close', (code) => process.exit(code ?? 1));
