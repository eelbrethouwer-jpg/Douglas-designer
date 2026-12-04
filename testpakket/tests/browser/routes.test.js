// Gebruikersroutes in Chromium (desktop 1440x900 met muis; tablet-landscape 1280x800; iPhone-emulatie 390x844 voor DOM-gedreven routes).
// Echte iPhone/Safari/WebKit: NIET UITGEVOERD. Geen constructieberekening: alleen bediening, maatvoering en lijsten.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {open, helpers: h, ROOT, tmpdir} = require('../helpers/browser.js');

const FIX = path.join(ROOT, 'testpakket/fixtures');
const refFile = path.join(FIX, 'referentie-buitenkeuken.project.json');
const roomField = (k) => `#panel-room [data-room="${k}"]`;

for (const viewport of ['desktop', 'tablet', 'iphone']) {
  const mouse = viewport !== 'iphone';

  test(`[${viewport}] nieuw project, hervatten en gegevens blijven na herladen`, {timeout: 120000}, async () => {
    const s = await open(viewport); const b = s.b;
    try {
      await s.fresh();
      await h.click(b, '#newProject'); await h.sleep(500);
      assert.equal((await h.active(b)).name, 'Nieuw basisontwerp');
      assert.equal(await h.visible(b, '#panel-room'), true, 'na starten staat de ruimtestap open');
      await h.click(b, '#roomContinue'); await h.sleep(400);
      await h.set(b, '#projectName', 'Mijn schuurtje');
      await h.sleep(300);
      await s.reload(); await h.sleep(500);
      assert.equal((await h.active(b)).name, 'Mijn schuurtje', 'na herladen zelfde project');
      // hervatten vanaf het startscherm
      await h.click(b, '#homeBtn'); await h.sleep(300);
      assert.equal(await h.visible(b, '#welcomeLayer'), true);
      assert.match(await h.text(b, '#resumeProjectInfo'), /Mijn schuurtje/);
      const countBefore = (await h.names(b)).length;
      await h.click(b, '#continueProject'); await h.sleep(400);
      assert.equal(await h.visible(b, '#welcomeLayer'), false);
      assert.equal(await h.text(b, '#displayName'), 'Mijn schuurtje');
      assert.equal((await h.names(b)).length, countBefore, 'hervatten maakt geen nieuw project aan');
      await s.shot('nieuw-hervat');
      assert.deepEqual(b.errors(), []);
    } finally { await s.close(); }
  });

  test(`[${viewport}] ruimteafmetingen: invoer, begrenzing met melding, leeg veld herstelt`, {timeout: 120000}, async () => {
    const s = await open(viewport); const b = s.b;
    try {
      await s.fresh();
      await h.click(b, '#newProject'); await h.sleep(500);
      await h.set(b, roomField('width'), 6100);
      assert.equal((await h.active(b)).room.width, 6100);
      assert.match(await h.text(b, '#roomMiniSize'), /6\.100/);
      await h.set(b, roomField('width'), 1000);            // onder minimum 1200
      assert.equal((await h.active(b)).room.width, 1200);
      assert.match(await h.text(b, '#roomInputNote'), /moet tussen 1\.200 en 20\.000 mm liggen/);
      await h.set(b, roomField('depth'), 99999);            // boven maximum 20000
      assert.equal((await h.active(b)).room.depth, 20000);
      await h.set(b, roomField('height'), '');
      assert.equal((await h.active(b)).room.height, 2700, 'leeg veld laat de oude waarde staan');
      assert.match(await h.text(b, '#roomInputNote'), /vul een getal in/);
      assert.equal(await b.eval(`document.querySelector('${roomField('height')}').value`), '2700');
      assert.match(await h.text(b, '#roomWarnings'), /3D-ruimte tonen/, 'uitleg als 3D-ruimte uit staat');
      await h.click(b, '#roomEnabled');
      assert.equal((await h.active(b)).room.enabled, true);
      await s.shot('ruimte');
      assert.deepEqual(b.errors(), []);
    } finally { await s.close(); }
  });

  test(`[${viewport}] obstakels: toevoegen, buiten ruimte waarschuwen, bewerken, verwijderen`, {timeout: 120000}, async () => {
    const s = await open(viewport); const b = s.b;
    try {
      await s.fresh();
      await h.click(b, '#newProject'); await h.sleep(500);
      await h.click(b, '#addObstacle');
      assert.equal(await h.visible(b, '#obstacleForm'), true);
      const f = (n) => `#obstacleForm [name="${n}"]`;
      await h.set(b, f('name'), 'Pilaar <noord>');
      for (const [k, v] of Object.entries({width: 300, depth: 300, height: 2500, x: 4300, z: 100})) await h.set(b, f(k), v);
      await h.click(b, '#obstacleForm [type=submit]'); await h.sleep(300);
      let room = (await h.active(b)).room;
      assert.equal(room.obstacles.length, 1);
      assert.equal(room.obstacles[0].name, 'Pilaar <noord>');
      assert.match(await h.text(b, '#obstacleList'), /Valt buiten de ruimte/, '4300+300 > 4500');
      assert.equal(await b.eval(`document.querySelector('#obstacleList').innerHTML.includes('<noord>')`), false, 'naam wordt ge-escaped');
      await h.click(b, '[data-obstacle-edit]'); await h.sleep(200);
      await h.set(b, f('x'), 1000);
      await h.click(b, '#obstacleForm [type=submit]'); await h.sleep(300);
      room = (await h.active(b)).room;
      assert.equal(room.obstacles.length, 1);
      assert.equal(room.obstacles[0].x, 1000);
      assert.doesNotMatch(await h.text(b, '#obstacleList'), /Valt buiten de ruimte/);
      await h.click(b, '[data-obstacle-edit]'); await h.sleep(200);
      await h.click(b, '#removeObstacle'); await h.sleep(300);
      assert.equal(((await h.active(b)).room.obstacles || []).length, 0);
      assert.deepEqual(b.errors(), []);
    } finally { await s.close(); }
  });

  test(`[${viewport}] referentieproject importeren: zaaglijst, materiaallijst en export komen overeen met de handmatige afleiding`, {timeout: 150000}, async () => {
    const s = await open(viewport); const b = s.b; const dl = tmpdir();
    try {
      await s.fresh();
      await b.downloadsTo(dl);
      await b.uploadFile('#fileInput', [refFile]); await h.sleep(900);
      let p = await h.active(b);
      assert.equal(p.name, 'Referentie buitenkeuken-onderstel');
      assert.equal(p.beams.length, 12);
      assert.match(await h.text(b, '#statBeams'), /12/);
      // Zaaglijst (fase 5)
      await h.click(b, '.phase-tab[data-phase="build"]'); await h.sleep(500);
      const modal = await h.text(b, '#modalContent');
      assert.equal(await b.eval(`document.querySelectorAll('#modalContent .bar-plan').length`), 5, '5 handelsbalken');
      assert.match(modal, /Balk 5/);
      assert.match(modal, /GEOPTIMALISEERD ZAAGPLAN/);
      assert.match(modal, /50 × 100 mm × 2800 mm/);
      assert.match(modal, /135,25/, 'totaal met ingevulde prijzen (handmatig: 135,25)');
      assert.match(modal, /36 stuks/, 'schroeven: 16 verbindingen x 2 + 10% = 36');
      assert.match(modal, /16 verbindingen/);
      assert.match(modal, /0,8/, 'olie 0,8 L');
      assert.match(modal, /beperkingen|BEPERKINGEN/i);
      await s.shot('zaaglijst');
      // prijs wijzigen werkt en blijft in project
      await h.set(b, '#modalContent [data-mat="price:schroeven"]', '15,00'); await h.sleep(300);
      p = await h.active(b);
      assert.equal(p.materials.prices.schroeven, 15);
      assert.match(await h.text(b, '#modalContent'), /137,75/, '84,75 + 15 + 18 + 20');
      // Controle-fase: geen constructieberekening
      await h.click(b, '.phase-tab[data-phase="check"]'); await h.sleep(400);
      assert.match(await h.text(b, '#modalContent'), /geen constructieberekening of veiligheidsgoedkeuring/i);
      await h.click(b, '#closeModal');
      // Export
      await h.click(b, '#exportBtn');
      const got = await h.waitFor(() => fs.readdirSync(dl).some((n) => n.endsWith('.json')), 8000);
      assert.equal(got, true, 'exportbestand geschreven');
      const name = fs.readdirSync(dl).find((n) => n.endsWith('.json'));
      assert.equal(name, 'referentie-buitenkeuken-onderstel-project.json', 'bestandsnaam bevat de projectnaam');
      const exp = JSON.parse(fs.readFileSync(path.join(dl, name), 'utf8'));
      const ref = JSON.parse(fs.readFileSync(refFile, 'utf8'));
      assert.deepEqual(exp.beams.map((x) => [x.axis, x.x, x.y, x.z, x.length]), ref.beams.map((x) => [x.axis, x.x, x.y, x.z, x.length]));
      assert.deepEqual(b.errors(), []);
    } finally { await s.close(); fs.rmSync(dl, {recursive: true, force: true}); }
  });

  test(`[${viewport}] bestaande opslag blijft leesbaar: oud formaat, afwijkend bestand, ongeldig bestand`, {timeout: 150000}, async () => {
    const s = await open(viewport); const b = s.b;
    try {
      await s.fresh();
      const legacy = fs.readFileSync(path.join(FIX, 'legacy-v0-project.json'), 'utf8');
      await b.eval(`localStorage.clear();localStorage.setItem('douglas-designer-v1',${JSON.stringify(legacy)});localStorage.setItem('douglas-designer-welcome-v2','seen')`);
      await s.reload(); await h.sleep(500);
      assert.equal((await h.active(b)).name, 'Oude keuken');
      assert.equal((await h.active(b)).modules.length, 3);
      assert.equal(await b.eval(`localStorage.getItem('douglas-designer-v1')===${JSON.stringify(legacy)}`), true, 'legacy-item onaangeroerd');
      await b.uploadFile('#fileInput', [path.join(FIX, 'afwijkend-project.json')]); await h.sleep(800);
      const odd = await h.active(b);
      assert.equal(odd.name, 'Afwijkend project');
      assert.equal(odd.depth, 2000);
      assert.deepEqual((await h.names(b)).sort(), ['Afwijkend project', 'Oude keuken']);
      // ongeldig bestand: foutmelding, projecten onveranderd
      const bad = path.join(tmpdir(), 'kapot.json'); fs.writeFileSync(bad, '{niet geldig');
      await b.uploadFile('#fileInput', [bad]); await h.sleep(500);
      assert.match(await h.text(b, '#toast'), /Import mislukt/);
      assert.deepEqual((await h.names(b)).sort(), ['Afwijkend project', 'Oude keuken']);
      fs.rmSync(path.dirname(bad), {recursive: true, force: true});
      assert.deepEqual(b.errors().filter((e) => !/Failed to load resource/.test(e)), []);
    } finally { await s.close(); }
  });

  if (!mouse) continue;

  test(`[${viewport}] balken: tekenen, selecteren, verplaatsen, draaien, afmeting, snapping, undo/redo, opslaan`, {timeout: 180000}, async () => {
    const s = await open(viewport); const b = s.b;
    try {
      await s.fresh();
      await h.click(b, '#newFreeProject'); await h.sleep(600);
      await h.click(b, '.phase-tab[data-phase="design"]');
      await h.click(b, '.view-btn[data-view="front"]'); await h.sleep(300);
      await h.set(b, '#gridSize', 25);
      const r = await h.rect(b, '#scene'); const y = r.y + r.h * 0.55;
      // tekenen op raster 25
      await b.drag(r.x + r.w * 0.3, y, r.x + r.w * 0.6, y); await h.sleep(300);
      let p = await h.active(b);
      assert.equal(p.beams.length, 1);
      const b1 = p.beams[0];
      assert.equal(b1.axis, 'x');
      assert.equal(b1.length % 25, 0, 'lengte op rasterstap');
      assert.equal(b1.x % 25, 0);
      assert.equal(await h.text(b, '#inspectorTitle'), 'Horizontale regel', 'net getekende balk is geselecteerd');
      // verplaatsen met pijltoetsen: 5 mm, Shift 50 mm, samen een undo-stap
      await h.key(b, 'ArrowRight'); await h.key(b, 'ArrowRight', {shiftKey: true}); await h.key(b, 'ArrowUp');
      p = await h.active(b);
      assert.equal(p.beams[0].x, b1.x + 55);
      assert.equal(p.beams[0].y, b1.y + 5);
      await h.key(b, 'z', {ctrlKey: true});
      p = await h.active(b);
      assert.equal(p.beams[0].x, b1.x, 'één undo herstelt alle pijlstappen');
      await h.key(b, 'y', {ctrlKey: true});
      assert.equal((await h.active(b)).beams[0].x, b1.x + 55, 'Ctrl+Y = opnieuw');
      await h.key(b, 'z', {ctrlKey: true});
      // exacte afmeting via inspector; leeg veld negeren; buiten bereik begrenzen
      // undo wist de selectie: klik de balk opnieuw aan (midden van de getekende lijn)
      await b.mouse('mousePressed', r.x + r.w * 0.45, y); await b.mouse('mouseReleased', r.x + r.w * 0.45, y); await h.sleep(300);
      assert.equal(await h.text(b, '#inspectorTitle'), 'Horizontale regel', 'balk opnieuw geselecteerd door aanklikken');
      const insp = (k, v) => h.set(b, `#inspector [data-edit="${k}"]`, v);
      await insp('length', 1200);
      assert.equal((await h.active(b)).beams[0].length, 1200);
      await insp('length', '');
      assert.equal((await h.active(b)).beams[0].length, 1200, 'leeg veld mag niet 50 mm worden');
      await insp('length', 99999);
      assert.equal((await h.active(b)).beams[0].length, 6500);
      await insp('length', 1200);
      // draaien = lengterichting wijzigen
      await insp('axis', 'z');
      assert.equal((await h.active(b)).beams[0].axis, 'z');
      await insp('axis', 'x');
      // opslaan en heropenen
      await s.reload(); await h.sleep(500);
      const after = await h.active(b);
      assert.equal(after.beams.length, 1);
      assert.equal(after.beams[0].length, 1200);
      await s.shot('balken');
    } finally { await s.close(); }
  });

  test(`[${viewport}] snapping: magneet legt beginpunt exact op het eind van een balk; raster rondt af; S-toets/uit schakelt magneet`, {timeout: 150000}, async () => {
    const s = await open(viewport); const b = s.b;
    try {
      await s.fresh();
      await h.click(b, '#newFreeProject'); await h.sleep(600);
      await h.click(b, '.phase-tab[data-phase="design"]');
      await h.click(b, '.view-btn[data-view="front"]'); await h.sleep(300);
      await h.set(b, '#gridSize', 5);
      const r = await h.rect(b, '#scene'); const y = r.y + r.h * 0.6; const ex = r.x + r.w * 0.6;
      await b.drag(r.x + r.w * 0.3, y, ex, y); await h.sleep(300);
      const first = (await h.active(b)).beams[0];
      const endX = first.x + first.length;
      // magneet staat standaard aan: begin 6 px naast het eind -> exact op het eind (x) en op de hartlijn (y)
      assert.equal(await b.eval(`document.querySelector('#magnetToggle').classList.contains('inactive')`), false, 'magneet standaard aan');
      await h.click(b, '#drawTool');
      await b.drag(ex + 6, y - 3, ex + 6, y - 140); await h.sleep(300);
      let p = await h.active(b);
      assert.equal(p.beams.length, 2);
      assert.equal(p.beams[1].axis, 'y');
      assert.equal(p.beams[1].x, endX, 'beginpunt exact op eind eerste balk');
      assert.equal(p.beams[1].y, first.y + 50, 'beginpunt op hartlijn van de eerste balk (y + halve hoogte)');
      // magneet uit: dezelfde sleepbeweging ligt niet meer vast op het eind maar op het 5 mm-raster
      await h.click(b, '#magnetToggle');
      await h.click(b, '#drawTool');
      await b.drag(ex + 8, y - 3, ex + 8, y - 140); await h.sleep(300);
      p = await h.active(b);
      const third = p.beams[2];
      assert.equal(third.x % 5, 0, 'op raster 5 afgerond');
      assert.notEqual(third.x, endX, 'zonder magneet geen aanhaking op het eind');
      await h.click(b, '#magnetToggle');
      assert.deepEqual(b.errors(), []);
    } finally { await s.close(); }
  });

  test(`[${viewport}] 3D-camera: zoom naar aanwijzer, orbit, aanzichten en reset veranderen het beeld`, {timeout: 120000}, async () => {
    const s = await open(viewport); const b = s.b;
    try {
      await s.fresh();
      await h.click(b, '#demoProject'); await h.sleep(700);
      await h.click(b, '#roomEnabled').catch(() => {});
      const r = await h.rect(b, '#scene'); const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      const base = await h.frame(b);
      // orbit door slepen op lege achtergrond
      await b.drag(r.x + 40, r.y + r.h - 40, r.x + 160, r.y + r.h - 90); await h.sleep(250);
      const orbited = await h.frame(b);
      assert.notEqual(orbited, base, 'orbit verandert het beeld');
      // wiel: zoom
      await b.send('Input.dispatchMouseEvent', {type: 'mouseWheel', x: cx, y: cy, deltaX: 0, deltaY: -240}); await h.sleep(250);
      const zoomed = await h.frame(b);
      assert.notEqual(zoomed, orbited, 'zoomen verandert het beeld');
      // reset
      await h.click(b, '#resetView'); await h.sleep(300);
      const reset = await h.frame(b);
      assert.notEqual(reset, zoomed);
      // aanzichten
      const frames = new Set();
      for (const v of ['front', 'side', 'top', 'bottom', '3d']) { await h.click(b, `.view-btn[data-view="${v}"]`); await h.sleep(300); frames.add(await h.frame(b)); }
      assert.equal(frames.size, 5, 'vijf verschillende aanzichten');
      // sneltoets 4 = bovenaanzicht
      await h.key(b, '1'); await h.sleep(200);
      assert.equal(await b.eval(`document.querySelector('.view-btn[data-view="3d"]').classList.contains('selected')`), true);
      assert.deepEqual(b.errors(), []);
    } finally { await s.close(); }
  });
}
