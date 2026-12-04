// Layout per viewport (iPhone-emulatie 390x844, tablet-landscape 1280x800, desktop 1440x900), foutpaden, beveiliging en prestaties.
// Chromium-emulatie: GEEN echte iPhone/Safari/WebKit (NIET UITGEVOERD).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {open, helpers: h, ROOT, tmpdir} = require('../helpers/browser.js');

const refFile = path.join(ROOT, 'testpakket/fixtures/referentie-buitenkeuken.project.json');

for (const viewport of ['iphone', 'tablet', 'desktop']) {
  test(`[${viewport}] layout: geen horizontale scroll, modals passen, werkbalk/zoomknoppen overlappen niet`, {timeout: 180000}, async () => {
    const s = await open(viewport); const b = s.b;
    try {
      await s.fresh();
      assert.ok(await h.overflowX(b) <= 0, 'startscherm scrolt horizontaal');
      await s.shot('start');
      await b.uploadFile('#fileInput', [refFile]); await h.sleep(900);
      await h.click(b, '.phase-tab[data-phase="design"]'); await h.sleep(500);
      assert.ok(await h.overflowX(b) <= 0, 'ontwerpscherm scrolt horizontaal');
      await s.shot('ontwerp');
      const vw = await b.eval('innerWidth'), vh = await b.eval('innerHeight');
      if (viewport === 'iphone') {
        await h.click(b, '#newFreeProject').catch(() => {});
        const bar = await h.rect(b, '.mobile-bottom');
        assert.ok(Math.abs(bar.b - vh) <= 2, 'onderbalk zit onderaan het scherm');
        const tabs = await b.eval(`[...document.querySelectorAll('.mobile-bottom .mobile-tab')].map(e=>{const r=e.getBoundingClientRect();return [r.left,r.right,r.height]})`);
        assert.ok(tabs.length >= 4 && tabs.every(([l, r, ht]) => l >= 0 && r <= vw + 1 && ht >= 40), 'onderbalk-knoppen binnen scherm en >= 40 px hoog (tikdoel)');
      }
      // werkbalk en zoomknoppen
      const tools = await h.rect(b, '.draw-controls'), zoom = await h.rect(b, '.stage-tools');
      if (viewport === 'iphone') assert.ok(tools.r <= zoom.x + 1, 'werkbalk loopt niet onder de zoomknoppen');
      // modals: zaaglijst
      await h.click(b, '.phase-tab[data-phase="build"]'); await h.sleep(500);
      const m = await h.rect(b, '#modalBackdrop .modal');
      assert.ok(m.x >= -1 && m.r <= vw + 1 && m.y >= -1 && m.b <= vh + 1, `zaaglijst-modal past in ${vw}x${vh}: ${JSON.stringify(m)}`);
      assert.ok(await h.overflowX(b) <= 0, 'modal veroorzaakt horizontale scroll');
      await s.shot('zaaglijst-modal');
      const close = await h.rect(b, '#closeModal');
      assert.ok(close.w >= 30 && close.h >= 30 && close.r <= vw && close.b <= vh, 'sluitknop bereikbaar');
      await h.click(b, '#closeModal'); await h.sleep(200);
      assert.equal(await h.visible(b, '#modalBackdrop'), false);
      // Escape sluit modal, ook met toetsenbordfocus in het venster
      await h.click(b, '.phase-tab[data-phase="check"]'); await h.sleep(300);
      await h.key(b, 'Escape'); await h.sleep(200);
      assert.equal(await h.visible(b, '#modalBackdrop'), false, 'Escape sluit het controlevenster');
      // ruimte-paneel
      await h.click(b, '.phase-tab[data-phase="room"]'); await h.sleep(400);
      assert.ok(await h.overflowX(b) <= 0);
      await s.shot('ruimte');
      assert.deepEqual(b.errors(), []);
    } finally { await s.close(); }
  });
}

test('negatief: Delete/Backspace achter een open venster wijzigt het ontwerp niet (regressie)', {timeout: 120000}, async () => {
  const s = await open('desktop'); const b = s.b;
  try {
    await s.fresh();
    await h.click(b, '#demoProject'); await h.sleep(600);
    await h.click(b, '#panel-modules [data-select-module]'); await h.sleep(200);
    const n = (await h.active(b)).modules.length;
    await h.click(b, '.phase-tab[data-phase="build"]'); await h.sleep(400);
    await h.key(b, 'Delete'); await h.key(b, 'Backspace');
    assert.equal((await h.active(b)).modules.length, n);
    await h.key(b, 'Escape'); await h.sleep(200);
    await h.click(b, '#panel-modules [data-select-module]');
    await h.key(b, 'Delete'); await h.sleep(200);
    assert.equal((await h.active(b)).modules.length, n - 1, 'zonder venster wel');
  } finally { await s.close(); }
});

test('beveiliging: HTML in namen wordt nooit uitgevoerd (project, module, balk, obstakel)', {timeout: 120000}, async () => {
  const s = await open('desktop'); const b = s.b;
  try {
    await s.fresh();
    const evil = '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>';
    const p = JSON.parse(fs.readFileSync(refFile, 'utf8'));
    p.name = evil; p.beams[0].name = evil; p.panels[0].name = evil;
    p.modules = [{id: 'm1', kind: 'open', width: 500, name: evil}];
    p.room = {enabled: true, width: 4500, depth: 3200, height: 2700, obstacles: [{id: 'o1', name: evil, width: 100, depth: 100, height: 100, x: 0, z: 0}]};
    const file = path.join(tmpdir(), 'evil.json'); fs.writeFileSync(file, JSON.stringify(p));
    await b.uploadFile('#fileInput', [file]); await h.sleep(900);
    for (const phase of ['design', 'room', 'build', 'check']) { await h.click(b, `.phase-tab[data-phase="${phase}"]`); await h.sleep(350); if (phase === 'build' || phase === 'check') await h.click(b, '#closeModal'); }
    await h.click(b, '.phase-tab[data-phase="design"]');
    await h.click(b, '.side-tab[data-panel="beams"]'); await h.sleep(200);
    assert.equal(await b.eval('window.__xss'), undefined, 'geen script uitgevoerd');
    assert.equal(await b.eval(`document.querySelectorAll('img[src="x"]').length`), 0, 'geen ingevoegde img-elementen');
    assert.equal(await h.text(b, '#displayName'), evil.slice(0, 80), 'naam toont als platte tekst');
    fs.rmSync(path.dirname(file), {recursive: true, force: true});
  } finally { await s.close(); }
});

test('foutpad: opslag vol -> duidelijke melding, geen dataverlies in beeld, herstel via Opnieuw opslaan', {timeout: 120000}, async () => {
  const s = await open('desktop'); const b = s.b;
  try {
    await s.fresh();
    await h.click(b, '#newFreeProject'); await h.sleep(500);
    await h.click(b, '.phase-tab[data-phase="design"]');
    await b.eval(`window.__realSet=Storage.prototype.setItem;Storage.prototype.setItem=function(){const e=new Error('vol');e.name='QuotaExceededError';throw e;}`);
    await h.click(b, '#quickBeamBtn'); await h.sleep(200);
    await h.set(b, '#projectName', 'Wijziging bij volle opslag'); await h.sleep(300);
    assert.equal(await h.visible(b, '#saveRecovery'), true, 'herstelbalk zichtbaar');
    assert.match(await h.text(b, '#saveStatus'), /Opslaan mislukt/);
    assert.match(await h.text(b, '#saveError'), /Opslag is vol/);
    await b.eval('Storage.prototype.setItem=window.__realSet');
    await h.click(b, '#retrySave'); await h.sleep(300);
    assert.equal(await h.visible(b, '#saveRecovery'), false);
    assert.equal((await h.active(b)).name, 'Wijziging bij volle opslag', 'na herstel staat de wijziging in de opslag');
  } finally { await s.close(); }
});

test('foutpad: te groot importbestand en niet-Douglas JSON worden geweigerd zonder projecten te wijzigen', {timeout: 120000}, async () => {
  const s = await open('desktop'); const b = s.b; const dir = tmpdir();
  try {
    await s.fresh();
    const before = JSON.stringify(await h.names(b));
    const big = path.join(dir, 'groot.json'); fs.writeFileSync(big, JSON.stringify({modules: [], pad: 'x'.repeat(9 * 1024 * 1024)}));
    await b.uploadFile('#fileInput', [big]); await h.sleep(600);
    assert.match(await h.text(b, '#toast'), /Import mislukt/);
    const other = path.join(dir, 'ander.json'); fs.writeFileSync(other, JSON.stringify({hallo: 'wereld'}));
    await b.uploadFile('#fileInput', [other]); await h.sleep(600);
    assert.match(await h.text(b, '#toast'), /Geen geldig Douglas projectbestand/);
    assert.equal(JSON.stringify(await h.names(b)), before);
  } finally { await s.close(); fs.rmSync(dir, {recursive: true, force: true}); }
});

test('prestaties: project met 100 balken opent en tekent binnen ruime grenzen (gemeten, niet verzonnen)', {timeout: 180000}, async () => {
  const s = await open('desktop'); const b = s.b; const dir = tmpdir();
  try {
    await s.fresh();
    const p = JSON.parse(fs.readFileSync(refFile, 'utf8'));
    p.name = 'Prestatie 100 balken'; p.beams = [];
    for (let i = 0; i < 100; i++) p.beams.push({id: 'b' + i, name: 'Balk ' + i, axis: ['x', 'y', 'z'][i % 3], x: (i % 10) * 150, y: Math.floor(i / 10) * 120, z: (i % 7) * 60, length: 400 + (i % 5) * 100, profile: '50x100'});
    const file = path.join(dir, 'p100.json'); fs.writeFileSync(file, JSON.stringify(p));
    const t0 = Date.now();
    await b.uploadFile('#fileInput', [file]);
    const ok = await h.waitFor(async () => /100/.test(await h.text(b, '#statBeams')), 15000);
    const ms = Date.now() - t0;
    assert.ok(ok, '100 balken getoond');
    console.log(`GEMETEN: import en eerste render van 100 balken: ${ms} ms`);
    assert.ok(ms < 15000, `import 100 balken duurde ${ms} ms`);
    const t1 = Date.now();
    for (const v of ['front', 'side', 'top', '3d']) { await h.click(b, `.view-btn[data-view="${v}"]`); await h.sleep(100); }
    await h.click(b, '.phase-tab[data-phase="build"]');
    assert.ok(await h.waitFor(async () => /GEOPTIMALISEERD ZAAGPLAN/.test(await b.eval(`document.querySelector('#modalContent').textContent`)), 15000), 'zaaglijst getoond');
    console.log(`GEMETEN: 4 aanzichten + zaaglijst bij 100 balken: ${Date.now() - t1} ms`);
    assert.deepEqual(b.errors(), []);
  } finally { await s.close(); fs.rmSync(dir, {recursive: true, force: true}); }
});
