// Behoud van bestaande projecten: oude opslagformaten uit fixtures blijven leesbaar, niets wordt stil gewist of overschreven.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../../projects.js');
const M = require('../../model.js');

const fx = (n) => fs.readFileSync(path.join(__dirname, '../fixtures', n), 'utf8');
function fakeStorage(limit = Infinity) {
  const m = new Map();
  return {m, get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) { const used = [...m].reduce((s, [a, b]) => s + (a === k ? 0 : a.length + b.length), 0); if (used + k.length + String(v).length > limit) { const e = new Error('vol'); e.name = 'QuotaExceededError'; throw e; } m.set(k, String(v)); },
    removeItem(k) { m.delete(k); }};
}
let t0 = 1_800_000_000_000;
const mk = (s) => P.createStore(s, {now: () => (t0 += 1000)});

test('legacy v0-opslagitem wordt gemigreerd en blijft als back-up staan', () => {
  const s = fakeStorage(); const legacy = fx('legacy-v0-project.json');
  s.setItem(P.LEGACY_KEY, legacy);
  const r = mk(s).init(() => { throw new Error('geen nieuw project verwacht'); });
  assert.equal(r.migrated, true);
  assert.equal(r.project.name, 'Oude keuken');
  assert.equal(r.project.modules.length, 3);
  assert.equal(s.getItem(P.LEGACY_KEY), legacy, 'legacy-item onaangeroerd');
  const p = M.normalizeProject(r.project);
  assert.equal(p.modules.length, 3);
  assert.equal(p.modules[0].kind, 'drawers');
  assert.equal(p.stockLength, 2800);           // ontbrekende velden krijgen standaardwaarden
  assert.equal(M.boardPlan(p).pieces > 0, true);
});

test('afwijkend/toekomstig project: ongeldige waarden worden begrensd, onbekende modules genegeerd, niets crasht', () => {
  const p = M.normalizeProject(JSON.parse(fx('afwijkend-project.json')));
  assert.equal(p.depth, 2000);
  assert.equal(p.height, 400);
  assert.equal(p.stockLength, 1000);
  assert.equal(p.kerf, 10);
  assert.equal(p.modules.length, 1);
  assert.equal(p.modules[0].kind, 'open');
  assert.equal(p.beams.length, 1);
  assert.equal(p.beams[0].axis, 'x');
  assert.equal(p.beams[0].length, 6500);
  assert.equal(p.beams[0].profile, M.DEFAULT_PROFILE);
  assert.doesNotThrow(() => M.boardPlan(p));
});

test('referentieproject: opslaan, herladen en export/import behouden alle gegevens', () => {
  const s = fakeStorage(); const st = mk(s);
  const ref = JSON.parse(fx('referentie-buitenkeuken.project.json'));
  const created = st.create(M.normalizeProject(ref));
  assert.equal(created.ok, true);
  const back = st.load(created.id);
  assert.equal(back.beams.length, 12);
  assert.deepEqual(back.beams.map((b) => b.length), ref.beams.map((b) => b.length));
  // export -> import in een lege opslag
  const dump = st.exportAll();
  const s2 = fakeStorage(); const st2 = mk(s2);
  const imp = st2.importAll(dump);
  assert.equal(imp.ok, true);
  assert.equal(imp.added, 1);
  const again = st2.load(st2.list()[0].id);
  assert.equal(again.name, ref.name);
  assert.equal(again.beams.length, 12);
  assert.equal(M.boardPlan(M.normalizeProject(again)).boards.length, 5);
});

test('beschadigde index: projecten worden uit de projectitems teruggevonden (zelfherstel)', () => {
  const s = fakeStorage(); const st = mk(s);
  const a = st.create(M.normalizeProject(JSON.parse(fx('referentie-buitenkeuken.project.json'))));
  st.create(M.normalizeProject(JSON.parse(fx('legacy-v0-project.json'))));
  s.setItem(P.INDEX_KEY, '{kapot');
  const st2 = mk(s);
  const names = st2.list().map((i) => i.name).sort();
  assert.deepEqual(names, ['Oude keuken', 'Referentie buitenkeuken-onderstel']);
  assert.ok(st2.load(a.id).beams.length === 12);
});

test('volle opslag: save meldt fout, bestaand project blijft ongewijzigd leesbaar', () => {
  const s = fakeStorage(); const st = mk(s);
  const c = st.create(M.normalizeProject(JSON.parse(fx('referentie-buitenkeuken.project.json'))));
  const used = [...s.m].reduce((n, [k, v]) => n + k.length + v.length, 0);
  const small = fakeStorage(used + 5); for (const [k, v] of s.m) small.m.set(k, v);
  const st2 = mk(small);
  const big = M.normalizeProject(JSON.parse(fx('referentie-buitenkeuken.project.json')));
  big.name = 'X'.repeat(80); big.beams.push(...Array.from({length: 80}, (_, i) => ({...big.beams[0], id: 'extra' + i, name: 'Extra balk ' + i})));
  const r = st2.save(c.id, big);
  assert.equal(r.ok, false);
  assert.match(r.error, /Opslag is vol/);
  assert.equal(st2.load(c.id).beams.length, 12, 'oude versie intact');
});

test('verwijderen gaat via prullenbak en kan worden teruggezet', () => {
  const s = fakeStorage(); const st = mk(s);
  const a = st.create(M.normalizeProject(JSON.parse(fx('referentie-buitenkeuken.project.json'))));
  st.create(M.normalizeProject(JSON.parse(fx('legacy-v0-project.json'))));
  assert.equal(st.trash(a.id).ok, true);
  assert.equal(st.list().length, 1);
  assert.equal(st.trashList().length, 1);
  const rest = st.restore(st.trashList()[0].trashId ?? st.trashList()[0].id);
  assert.equal(rest.ok, true);
  assert.equal(st.list().length, 2);
});
