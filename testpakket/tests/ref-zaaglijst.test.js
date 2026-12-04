// Referentieproject: verwachtingen zijn HANDMATIG afgeleid (zie ../fixtures/REFERENTIE_BUITENKEUKEN_AFLEIDING.md)
// en staan hier als vaste getallen; ze komen niet uit boardPlan()/materials.build().
// Geen constructieberekening: dit test alleen maatvoering, zaaglijst en materiaalaantallen.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('../../model.js');
const MAT = require('../../materials.js');

const fixturePath = path.join(__dirname, '../fixtures/referentie-buitenkeuken.project.json');
const raw = () => JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
const load = (patch = {}) => M.normalizeProject({...raw(), ...patch});
const sum = (a) => a.reduce((s, x) => s + x, 0);

test('fixture is exact wat de afleiding beschrijft (12 balken, maten uit coordinaten)', () => {
  const r = raw();
  assert.equal(r.beams.length, 12);
  const len = {};
  for (const b of r.beams) len[b.length] = (len[b.length] || 0) + 1;
  assert.deepEqual(len, {500: 4, 900: 4, 1700: 4});
  assert.equal(sum(r.beams.map((b) => b.length)), 12400);
  // maatcontrole uit de tekening: regels lopen tussen de poten, totale buitenmaat 1800 x 700 x 900
  const legs = r.beams.filter((b) => b.name === 'Poot');
  assert.equal(Math.min(...legs.map((b) => b.x)), 0);
  assert.equal(Math.max(...legs.map((b) => b.x)) + 50, 1800);
  assert.equal(Math.max(...legs.map((b) => b.z)) + 100, 700);
  const xr = r.beams.find((b) => b.id === 'regel-boven-v');
  assert.equal(xr.x, 50);
  assert.equal(xr.x + xr.length, 1750);
  const zr = r.beams.find((b) => b.id === 'zij-boven-l');
  assert.equal(zr.z, 100);
  assert.equal(zr.z + zr.length, 600);
});

test('laden behoudt alle balken en instellingen zonder stille wijziging', () => {
  const p = load();
  assert.equal(p.beams.length, 12);
  assert.equal(p.modules.length, 0);
  assert.equal(p.stockLength, 2800);
  assert.equal(p.kerf, 3);
  assert.equal(p.beamPrice, 16.95);
  assert.equal(p.countertop, false);
  assert.deepEqual(p.beams.map((b) => [b.id, b.axis, b.x, b.y, b.z, b.length, b.profile]),
    raw().beams.map((b) => [b.id, b.axis, b.x, b.y, b.z, b.length, b.profile]));
  assert.equal(p.panels.length, 1);
});

test('zaaglijst: 5 handelsbalken, indeling en restverlies exact zoals handmatig afgeleid', () => {
  const plan = M.boardPlan(load());
  assert.equal(plan.pieces, 12);
  assert.equal(plan.totalLength, 12400);
  assert.equal(plan.impossible.length, 0);
  assert.equal(plan.boards.length, 5);
  const boards = plan.boards.map((b) => ({cuts: b.cuts.map((c) => c.length), used: b.used, rest: 2800 - b.used}));
  const perBoard = boards.map((b) => b.cuts.join('+') + '|' + b.used + '|' + b.rest).sort();
  assert.deepEqual(perBoard, [
    '1700+900|2603|197', '1700+900|2603|197', '1700+900|2603|197', '1700+900|2603|197',
    '500+500+500+500|2009|791']);
  assert.equal(plan.waste, 1579);
  assert.equal(sum(boards.map((b) => b.used)), 12421); // 12 400 + 21 mm zaagsneden
  assert.equal(plan.estimatedPrice, 84.75);
  // geen stuk gaat verloren of verdubbelt: lengte-multiset gelijk aan het ontwerp
  const cutLens = plan.boards.flatMap((b) => b.cuts.map((c) => c.length)).sort((a, b) => a - b);
  assert.deepEqual(cutLens, [500, 500, 500, 500, 900, 900, 900, 900, 1700, 1700, 1700, 1700]);
  // 5 is ook het theoretische minimum: ceil(12400 / 2800) = 5
  assert.equal(Math.ceil(12400 / 2800), 5);
});

test('zaaglijst-groepen: aantallen per lengte', () => {
  const groups = M.boardPlan(load()).groups;
  const byLen = {};
  for (const g of groups) byLen[g.length] = (byLen[g.length] || 0) + g.count;
  assert.deepEqual(byLen, {1700: 4, 900: 4, 500: 4});
});

test('grenswaarden zaagsnede en handelslengte (handmatig afgeleid)', () => {
  const k0 = M.boardPlan(load({kerf: 0}));
  assert.equal(k0.boards.length, 5);
  assert.equal(k0.waste, 1600);
  const k10 = M.boardPlan(load({kerf: 10}));
  assert.equal(k10.boards.length, 5);
  assert.equal(k10.waste, 1530);
  const short = M.boardPlan(load({stockLength: 1699}));
  assert.equal(short.impossible.length, 4);
  assert.ok(short.impossible.every((c) => c.length === 1700));
  assert.match(M.stockWarning(short, 1699), /4 stuk\(s\) langer dan de handelslengte van 1699 mm\. Langste zaagstuk: 1700 mm/);
  const exact = M.boardPlan(load({stockLength: 3403}));
  assert.equal(exact.impossible.length, 0);
  assert.equal(exact.boards.length, 4);
  assert.equal(exact.waste, 1188);
  assert.equal(M.stockWarning(exact, 3403), '');
});

test('materiaallijst: balken, schroeven, bekleding, olie en totaal exact', () => {
  const p = load();
  const list = MAT.build(p, M);
  const line = (id) => list.groups.flatMap((g) => g.lines).find((l) => l.id === id);
  assert.equal(line('balken-50x100').qty, 5);
  assert.equal(line('balken-50x100').total, 84.75);
  assert.equal(list.joints, 16);
  assert.equal(list.screws, 36);
  assert.equal(line('schroeven').qty, 1);
  assert.equal(line('schroeven').unit, 'doos');
  assert.equal(line('schroeven').total, 12.5);
  assert.equal(line('bekleding').qty, 1.0);
  assert.equal(line('bekleding').total, 18);
  assert.equal(line('olie').qty, 0.8);
  assert.equal(line('olie').total, 20);
  assert.equal(list.total, 135.25);
  assert.deepEqual(list.groups.map((g) => g.title), ['Douglas balken', 'Bevestiging', 'Platen & werkblad', 'Afwerking']);
  assert.equal(list.stockWarning, '');
});

test('materiaallijst onafhankelijk geverifieerd: verbindingen via eigen geometrische orakel', () => {
  // Ander algoritme dan model.beamContacts: raak = kopvlak van balk A ligt op/in het lichaam van balk B (1 mm tolerantie),
  // en de doorsneden overlappen > 5 mm in beide overige assen. Hier met intervalrekening per balk uit de ruwe JSON.
  const dim = {x: (b) => [b.length, 100, 50], y: (b) => [50, b.length, 100], z: (b) => [50, 100, b.length]};
  const box = (b) => { const [w, h, d] = dim[b.axis](b); return {lo: [b.x, b.y, b.z], hi: [b.x + w, b.y + h, b.z + d], axis: 'xyz'.indexOf(b.axis)}; };
  const bs = raw().beams.map((b) => ({id: b.id, ...box(b)}));
  const pairs = new Set();
  for (const a of bs) for (const o of bs) {
    if (a === o || a.axis === o.axis) continue;
    for (const end of [a.lo[a.axis], a.hi[a.axis]]) {
      if (end < o.lo[a.axis] - 1 || end > o.hi[a.axis] + 1) continue;
      const ok = [0, 1, 2].filter((i) => i !== a.axis).every((i) => Math.min(a.hi[i], o.hi[i]) - Math.max(a.lo[i], o.lo[i]) > 5);
      if (ok) pairs.add([a.id, o.id].sort().join('~'));
    }
  }
  assert.equal(pairs.size, 16);
  assert.equal(MAT.build(load(), M).joints, pairs.size);
});

test('instellingen veranderen de uitkomst voorspelbaar (reserve 0 %, 1 schroef, 40 per doos)', () => {
  const p = load({materials: {...raw().materials, wastePct: 0, screwsPerJoint: 1, screwBox: 10}});
  const list = MAT.build(p, M);
  const line = (id) => list.groups.flatMap((g) => g.lines).find((l) => l.id === id);
  assert.equal(list.screws, 16);          // 16 x 1 x 1,0
  assert.equal(line('schroeven').qty, 2); // ceil(16 / 10)
  assert.equal(line('bekleding').qty, 0.9); // 0,9 m2 zonder reserve
  assert.equal(line('olie').qty, 0.8);    // olie niet afhankelijk van reserve
});

test('geen constructieberekening: documentatie en controles zijn expliciet', () => {
  const doc = fs.readFileSync(path.join(__dirname, '../fixtures/REFERENTIE_BUITENKEUKEN_AFLEIDING.md'), 'utf8');
  assert.match(doc, /geen constructieberekening/i);
  const app = fs.readFileSync(path.join(__dirname, '../../app.js'), 'utf8');
  assert.match(app, /Dit is geen constructieberekening of veiligheidsgoedkeuring/);
});
