const test=require('node:test');const assert=require('node:assert/strict');
const M=require('../model.js');const D=require('../documents.js');const S=require('../step-export.js');
const date=new Date('2026-01-02T03:04:05Z');

// Kleine STEP-lezer: genoeg om de topologie en geometrie van ons eigen bestand na te rekenen.
function read(text){
 const map=new Map();
 for(const m of text.matchAll(/^#(\d+)=(.*);\r$/gm))map.set(+m[1],m[2]);
 const refs=body=>[...body.replace(/'(?:[^']|'')*'/g,"''").matchAll(/#(\d+)/g)].map(m=>+m[1]);
 const ofType=t=>[...map].filter(([,b])=>b.startsWith(t+'('));
 const tuple=id=>/\(([^()]*)\)\)$/.exec(map.get(id))[1].split(',').map(Number);
 const vertex=id=>tuple(refs(map.get(id))[0]);
 const solids=ofType('MANIFOLD_SOLID_BREP').map(([,body])=>{
  const name=/^MANIFOLD_SOLID_BREP\('((?:[^']|'')*)'/.exec(body)[1];
  const faces=refs(map.get(refs(body)[0])).map(faceId=>{
   const [boundId,planeId]=refs(map.get(faceId));
   const edges=refs(map.get(refs(map.get(boundId))[0])).map(id=>{
    const b=map.get(id),edge=refs(b)[0],[a,z]=refs(map.get(edge)),forward=b.endsWith('.T.)');
    return {edge,from:forward?a:z,to:forward?z:a};
   });
   const [originId,normalId]=refs(map.get(refs(map.get(planeId))[0]));
   return {edges,origin:tuple(originId),normal:tuple(normalId),points:edges.map(x=>vertex(x.from))};
  });
  return {name,faces};
 });
 return {map,refs,solids};
}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// Volume met teken: positief betekent dat alle vlakken naar buiten wijzen.
const volume=s=>s.faces.reduce((sum,f)=>{const [a,b,c,d]=f.points;return sum+(dot(a,cross(b,c))+dot(a,cross(c,d)))/6;},0);
const bounds=s=>{const pts=s.faces.flatMap(f=>f.points);return [0,1,2].map(i=>[Math.min(...pts.map(p=>p[i])),Math.max(...pts.map(p=>p[i]))]);};

function checkSolid(s){
 assert.equal(s.faces.length,6,s.name);
 const uses=new Map();
 for(const f of s.faces){
  f.edges.forEach((x,i)=>{assert.equal(x.to,f.edges[(i+1)%4].from,'lus sluit: '+s.name);uses.set(x.edge,[...(uses.get(x.edge)||[]),x.from]);});
  for(const p of f.points)assert.ok(Math.abs(dot(f.normal,p.map((v,i)=>v-f.origin[i])))<1e-4,'vlak is plat: '+s.name);
 }
 assert.equal(uses.size,12);
 for(const u of uses.values()){assert.equal(u.length,2);assert.notEqual(u[0],u[1],'randen in tegengestelde richting');}
}

test('voorbeeldkeuken: één gesloten solid per balk plus werkblad, met kloppend volume en onderdeelcode',()=>{
 const p=M.demoProject(),file=read(S.toSTEP(p,M,D,{date})),beams=M.allBeams(p);
 assert.equal(file.solids.length,beams.length+1);
 file.solids.forEach(checkSolid);
 beams.forEach((b,i)=>{const q=M.beamBox(b),s=file.solids[i];
  assert.ok(Math.abs(volume(s)-q.w*q.h*q.d)<1e-3,s.name);
  assert.deepEqual(bounds(s),[[q.x,q.x+q.w],[q.z,q.z+q.d],[q.y,q.y+q.h]],'Z is hoogte: '+s.name);
 });
 assert.match(file.solids[0].name,/^D-001 Staander$/);
 assert.equal(file.solids.at(-1).name,'Werkblad');
});
test('alle verwijzingen bestaan, ids zijn uniek en de eenheid is millimeter',()=>{
 const text=S.toSTEP(M.demoProject(),M,D,{date}),file=read(text);
 for(const body of file.map.values())for(const id of file.refs(body))assert.ok(file.map.has(id),'ontbrekend #'+id);
 assert.equal(file.map.size,[...text.matchAll(/^#\d+=/gm)].length);
 assert.ok(text.startsWith('ISO-10303-21;\r\n'));assert.ok(text.endsWith('END-ISO-10303-21;\r\n'));
 assert.ok(text.includes('SI_UNIT(.MILLI.,.METRE.)'));assert.ok(text.includes("'2026-01-02T03:04:05'"));
 assert.doesNotMatch(text,/NaN|Infinity|undefined/);
});
test('lessenaarsdak: schuine panelen en daksparren blijven gesloten en vlak',()=>{
 const p=M.freeProject();
 p.panels=M.normalizePanels([{id:'r1',name:'Dakspar',kind:'rafter',x:0,y:2000,z:0,w:1000,h:150,d:50,slope:{axis:'x',y2:2300,h2:150}},
  {id:'w1',name:'Wand',x:0,y:100,z:0,w:20,h:2000,d:1000,slope:{axis:'z',y2:100,h2:2400}}]);
 const file=read(S.toSTEP(p,M,D,{date}));
 assert.equal(file.solids.length,2);file.solids.forEach(checkSolid);
 assert.ok(Math.abs(volume(file.solids[0])-1000*150*50)<1e-3);
 assert.ok(Math.abs(volume(file.solids[1])-20*1000*(2000+2400)/2)<1e-3);
});
test('namen met aanhalingstekens, backslash, accenten en regeleinden breken het bestand niet',()=>{
 const p=M.freeProject();p.name="Jan's ë \\ plan";
 p.beams.push({id:'a',name:"x');\nENDSEC;",axis:'x',x:0,y:0,z:0,length:500});
 const text=S.toSTEP(p,M,D,{date}),file=read(text);
 assert.ok(text.includes("'Jan''s \\X2\\00EB\\X0\\ \\\\ plan'"));
 assert.equal(file.solids.length,1);checkSolid(file.solids[0]);
 assert.equal([...text.matchAll(/^ENDSEC;/gm)].length,2);
 assert.match(text,/^[\x20-\x7e\r\n]*$/);
});
test('verwijderde framebalk ontbreekt; leeg ontwerp geeft een duidelijke fout',()=>{
 const p=M.demoProject(),n=S.solids(p,M,D).length;
 M.editFrameBeam(p,M.framePieces(p)[0].id,{disabled:true});
 assert.equal(S.solids(p,M,D).length,n-1);
 assert.throws(()=>S.toSTEP(M.freeProject(),M,D),/Geen onderdelen/);
});
