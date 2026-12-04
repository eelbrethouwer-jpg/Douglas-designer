// Smoke (<= 5 min): app start, hoofdscherm, kernfunctie, geen kritieke runtimefouten. Chromium, desktop.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {open, helpers: h} = require('../helpers/browser.js');

test('smoke: app start, voorbeeld openen, alle camerastanden, zaaglijst zonder JS-fouten', {timeout: 120000}, async () => {
  const s = await open('desktop');
  const b = s.b;
  try {
    await s.fresh();
    assert.equal(await h.visible(b, '#welcomeLayer'), true, 'welkomstscherm zichtbaar');
    assert.equal(await h.overflowX(b) <= 0, true, 'geen horizontale scroll');
    await s.shot('smoke-start');
    await h.click(b, '#demoProject');
    await h.sleep(600);
    assert.match(await h.text(b, '#statBeams'), /28/, '28 zaagstukken in voorbeeld');
    for (const v of ['front', 'side', 'top', 'bottom', '3d']) {
      assert.equal(await h.click(b, `.view-btn[data-view="${v}"]`), true, 'knop ' + v);
      await h.sleep(250);
    }
    await s.shot('smoke-3d');
    await h.click(b, '#openCutlist');
    await h.sleep(400);
    assert.match(await h.text(b, '#modalContent'), /MATERIAALLIJST/);
    assert.deepEqual(b.errors(), [], 'geen JS-fouten');
  } finally { await s.close(); }
});
