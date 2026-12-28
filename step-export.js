/* Douglas Designer — 3D-export: STEP (ISO 10303-21, AP214) voor CAD en USDZ voor AR Quick Look (iPhone/iPad).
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

  function solids(p, M, D, colors = {}) {
    const wood = colors.wood || '#b8824f', top = colors.top || '#696f70';
    const codes = new Map(D ? D.partsList(p, M).map(r => [r.id, r.code]) : []);
    const label = (id, name) => (codes.has(id) ? codes.get(id) + ' ' : '') + name;
    const list = [];
    const add = (name, q, color) => {
      if (q.w > 0 && q.h > 0 && q.d > 0) list.push({name, color, corners: boxCorners(q).map(toCad)});
    };
    for (const b of M.allBeams(p)) add(label(b.id, b.name), M.beamBox(b), wood);
    for (const q of p.panels || []) add(label(q.id, q.name), q, q.color);
    if (p.countertop) add('Werkblad', M.countertopBox(p), top);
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

  // ---------- USDZ voor AR Quick Look: meters, Y omhoog, voorkant naar +Z, 1:1 op ware grootte ----------
  // CAD (Z omhoog) → USD (Y omhoog) is een zuivere draaiing, dus de vlakken blijven naar buiten wijzen.
  const toUsd = ([x, y, z]) => [x, z, -y];
  const coord = n => String(Math.round(n * 1e6) / 1e6 || 0);
  const triple = v => `(${v.map(coord).join(', ')})`;
  const hexColor = c => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '#b8824f').toLowerCase();
  const linear = c => [1, 3, 5].map(i => {
    const v = parseInt(c.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });

  function usda(list) {
    const meshes = list.map(s => ({color: hexColor(s.color), points: s.corners.map(toUsd)}));
    // Midden van het ontwerp op het aangetikte punt; hoogte 0 blijft de grond.
    const all = meshes.flatMap(m => m.points);
    const span = i => all.reduce((r, p) => [Math.min(r[0], p[i]), Math.max(r[1], p[i])], [Infinity, -Infinity]);
    const [x, y, z] = [span(0), span(1), span(2)];
    const shift = [(x[0] + x[1]) / 2, Math.min(0, y[0]), (z[0] + z[1]) / 2];
    const out = ['#usda 1.0', '(', '    defaultPrim = "Design"', '    metersPerUnit = 1', '    upAxis = "Y"', ')', '',
      'def Xform "Design"', '{', '    def Scope "Materials"', '    {'];
    for (const color of new Set(meshes.map(m => m.color))) {
      const id = 'c_' + color.slice(1);
      out.push(`        def Material "${id}"`, '        {',
        `            token outputs:surface.connect = </Design/Materials/${id}/Surface.outputs:surface>`,
        '            def Shader "Surface"', '            {',
        '                uniform token info:id = "UsdPreviewSurface"',
        `                color3f inputs:diffuseColor = ${triple(linear(color))}`,
        '                float inputs:roughness = 0.8',
        '                float inputs:metallic = 0',
        '                token outputs:surface',
        '            }', '        }');
    }
    out.push('    }');
    meshes.forEach((m, n) => {
      const points = [], normals = [];
      for (const f of FACES) {
        // FACES verwijst naar CAD-hoekpunten; de draaiing naar USD behoudt de draairichting.
        const q = f.map(i => m.points[i].map((v, k) => (v - shift[k]) / 1000));
        const normal = unit(cross(sub(q[1], q[0]), sub(q[3], q[0])));
        for (const p of q) { points.push(triple(p)); normals.push(triple(normal)); }
      }
      out.push(`    def Mesh "part_${n + 1}" (`, '        prepend apiSchemas = ["MaterialBindingAPI"]', '    )', '    {',
        `        int[] faceVertexCounts = [${FACES.map(() => 4).join(', ')}]`,
        `        int[] faceVertexIndices = [${points.map((_, i) => i).join(', ')}]`,
        `        point3f[] points = [${points.join(', ')}]`,
        `        normal3f[] normals = [${normals.join(', ')}] (`, '            interpolation = "faceVarying"', '        )',
        '        uniform token subdivisionScheme = "none"',
        `        rel material:binding = </Design/Materials/c_${m.color.slice(1)}>`,
        '    }');
    });
    out.push('}', '');
    return out.join('\n');
  }

  function crc32(bytes) {
    let c = 0xffffffff;
    for (const b of bytes) {
      c ^= b;
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  // USDZ is een zip zonder compressie waarin de inhoud op een veelvoud van 64 bytes begint.
  function usdz(filename, text) {
    const data = new TextEncoder().encode(text), name = new TextEncoder().encode(filename);
    const extra = 4 + (64 - (30 + name.length + 4) % 64) % 64;
    const start = 30 + name.length + extra, central = start + data.length, end = central + 46 + name.length;
    const out = new Uint8Array(end + 22), view = new DataView(out.buffer);
    const u16 = (at, v) => view.setUint16(at, v, true), u32 = (at, v) => view.setUint32(at, v >>> 0, true);
    const crc = crc32(data);
    // versie, vlaggen, methode (0 = opslaan), tijd, datum (1-1-1980), crc, groottes, naamlengte
    const common = at => {
      u16(at, 20); u16(at + 2, 0); u16(at + 4, 0); u16(at + 6, 0); u16(at + 8, 0x21);
      u32(at + 10, crc); u32(at + 14, data.length); u32(at + 18, data.length); u16(at + 22, name.length);
    };
    u32(0, 0x04034b50); common(4); u16(28, extra); out.set(name, 30);
    u16(30 + name.length, 0x1986); u16(32 + name.length, extra - 4);
    out.set(data, start);
    u32(central, 0x02014b50); u16(central + 4, 20); common(central + 6); out.set(name, central + 46);
    u32(end, 0x06054b50); u16(end + 8, 1); u16(end + 10, 1); u32(end + 12, end - central); u32(end + 16, central);
    return out;
  }

  function toUSDZ(p, M, D, colors) {
    const list = solids(p, M, D, colors);
    if (!list.length) throw new Error('Geen onderdelen om te tonen');
    return usdz('design.usda', usda(list));
  }

  // Kubus van exact 1000 mm om de schaal van de camera ter plekke te controleren.
  function testBlockUSDZ() {
    const corners = boxCorners({x: 0, y: 0, z: 0, w: 1000, h: 1000, d: 1000}).map(toCad);
    return usdz('design.usda', usda([{color: '#d4a16b', corners}]));
  }

  return {solids, toSTEP, toUSDZ, testBlockUSDZ};
});
