/* Douglas Designer — STEP-export (ISO 10303-21, AP214) voor parametrische CAD-programma's.
   Pure functies, geen DOM en geen afhankelijkheden. Eenheden: millimeters.
   Elke balk, elk paneel en het werkblad wordt een eigen gesloten solid. Maatvoering voor controle;
   dit is geen constructieberekening en bevat geen verbindingen, beslag of apparatuur. */
(function(root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DouglasStep = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';

  // Hoekpunten: bit 0 = langs X, bit 1 = omhoog, bit 2 = naar achteren (model).
  function boxCorners(q) {
    const s = q.slope, out = [];
    for (let i = 0; i < 8; i++) {
      const ex = i & 1, top = (i >> 1) & 1, ez = (i >> 2) & 1;
      const far = s && (s.axis === 'x' ? ex : ez);
      const y = far ? s.y2 + (top ? s.h2 : 0) : q.y + (top ? q.h : 0);
      out.push([q.x + ex * q.w, y, q.z + ez * q.d]);
    }
    return out;
  }

  // Model (X breedte, Y hoogte, Z naar achteren) → CAD met Z omhoog. Het model is op het scherm
  // linkshandig, dus het omwisselen van Y en Z houdt het vooraanzicht ongespiegeld.
  const toCad = ([x, y, z]) => [x, z, y];

  // Zijvlakken als hoekpuntnummers, tegen de klok in gezien van buiten (in CAD-assen).
  const FACES = [
    [0, 2, 6, 4], [1, 5, 7, 3], // links, rechts
    [0, 1, 3, 2], [4, 6, 7, 5], // voor, achter
    [0, 4, 5, 1], [2, 3, 7, 6]  // onder, boven
  ];

  function solids(p, M, D) {
    const codes = new Map(D ? D.partsList(p, M).map(r => [r.id, r.code]) : []);
    const label = (id, name) => (codes.has(id) ? codes.get(id) + ' ' : '') + name;
    const list = [];
    const add = (name, q) => {
      if (q.w > 0 && q.h > 0 && q.d > 0) list.push({name, corners: boxCorners(q).map(toCad)});
    };
    for (const b of M.allBeams(p)) add(label(b.id, b.name), M.beamBox(b));
    for (const q of p.panels || []) add(label(q.id, q.name), q);
    if (p.countertop) add('Werkblad', M.countertopBox(p));
    return list;
  }

  // STEP-reals hebben altijd een punt; -0 wordt 0.
  function real(n) {
    const r = Math.round(n * 1e9) / 1e9 || 0;
    const s = String(r);
    if (s.includes('e')) return r.toFixed(9).replace(/0+$/, '');
    return s.includes('.') ? s : s + '.';
  }

  // Alleen afdrukbare ASCII; overige tekens volgens de \X2\-codering van ISO 10303-21.
  function str(value) {
    let out = '';
    for (const ch of String(value).replace(/[\u0000-\u001f\u007f]/g, ' ')) {
      if (ch === "'") out += "''";
      else if (ch === '\\') out += '\\\\';
      else if (ch.charCodeAt(0) < 127) out += ch;
      else {
        let hex = '';
        for (let i = 0; i < ch.length; i++) hex += ch.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0');
        out += '\\X2\\' + hex + '\\X0\\';
      }
    }
    return "'" + out + "'";
  }

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); };

  function toSTEP(p, M, D, opts = {}) {
    const parts = solids(p, M, D);
    if (!parts.length) throw new Error('Geen onderdelen om te exporteren');
    const data = [];
    const e = body => { data.push(`#${data.length + 1}=${body};`); return '#' + data.length; };
    const refs = a => '(' + a.join(',') + ')';
    const point = v => e(`CARTESIAN_POINT('',(${v.map(real).join(',')}))`);
    const dir = v => e(`DIRECTION('',(${v.map(real).join(',')}))`);
    const placement = (o, z, x) => e(`AXIS2_PLACEMENT_3D('',${point(o)},${dir(z)},${dir(x)})`);

    function brep(part) {
      const P = part.corners;
      const V = P.map(v => e(`VERTEX_POINT('',${point(v)})`));
      const edges = new Map();
      function oriented(a, b) {
        const key = Math.min(a, b) + '-' + Math.max(a, b);
        let edge = edges.get(key);
        if (!edge) {
          const d = sub(P[b], P[a]);
          const vector = e(`VECTOR('',${dir(unit(d))},1.)`);
          const line = e(`LINE('',${point(P[a])},${vector})`);
          edge = {from: a, id: e(`EDGE_CURVE('',${V[a]},${V[b]},${line},.T.)`)};
          edges.set(key, edge);
        }
        return e(`ORIENTED_EDGE('',*,*,${edge.id},${edge.from === a ? '.T.' : '.F.'})`);
      }
      const faces = FACES.map(f => {
        const loop = e(`EDGE_LOOP('',${refs(f.map((v, i) => oriented(v, f[(i + 1) % 4])))})`);
        const bound = e(`FACE_OUTER_BOUND('',${loop},.T.)`);
        const u = sub(P[f[1]], P[f[0]]);
        const normal = unit(cross(u, sub(P[f[3]], P[f[0]])));
        const plane = e(`PLANE('',${placement(P[f[0]], normal, unit(u))})`);
        return e(`ADVANCED_FACE('',(${bound}),${plane},.T.)`);
      });
      const shell = e(`CLOSED_SHELL('',${refs(faces)})`);
      return e(`MANIFOLD_SOLID_BREP(${str(part.name)},${shell})`);
    }

    const name = str(p.name || 'Douglas-ontwerp');
    const app = e(`APPLICATION_CONTEXT('core data for automotive mechanical design processes')`);
    e(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${app})`);
    const productContext = e(`PRODUCT_CONTEXT('',${app},'mechanical')`);
    const product = e(`PRODUCT(${name},${name},'',(${productContext}))`);
    e(`PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(${product}))`);
    const formation = e(`PRODUCT_DEFINITION_FORMATION('','',${product})`);
    const definitionContext = e(`PRODUCT_DEFINITION_CONTEXT('part definition',${app},'design')`);
    const definition = e(`PRODUCT_DEFINITION('design','',${formation},${definitionContext})`);
    const shape = e(`PRODUCT_DEFINITION_SHAPE('','',${definition})`);
    const length = e(`(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))`);
    const angle = e(`(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))`);
    const solid = e(`(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())`);
    const tolerance = e(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-6),${length},'distance_accuracy_value','')`);
    const context = e(`(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${tolerance}))` +
      `GLOBAL_UNIT_ASSIGNED_CONTEXT((${length},${angle},${solid}))REPRESENTATION_CONTEXT('',''))`);
    const origin = placement([0, 0, 0], [0, 0, 1], [1, 0, 0]);
    const bodies = parts.map(brep);
    const representation = e(`ADVANCED_BREP_SHAPE_REPRESENTATION(${name},${refs([origin, ...bodies])},${context})`);
    e(`SHAPE_DEFINITION_REPRESENTATION(${shape},${representation})`);

    const stamp = (opts.date || new Date()).toISOString().slice(0, 19);
    return ['ISO-10303-21;', 'HEADER;',
      `FILE_DESCRIPTION(('Douglas Designer: ontwerpmodel, geen constructieve goedkeuring'),'2;1');`,
      `FILE_NAME(${name},'${stamp}',(''),(''),'Douglas Designer','Douglas Designer','');`,
      `FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));`,
      'ENDSEC;', 'DATA;', ...data, 'ENDSEC;', 'END-ISO-10303-21;', ''].join('\r\n');
  }

  return {solids, toSTEP};
});
