const test=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const zlib=require('node:zlib');
const M=require('../model.js');const D=require('../documents.js');const S=require('../step-export.js');

// Leest ons eigen USDZ-bestand: één onbewerkt USDA-bestand in een zip.
function unpack(bytes){
 const b=Buffer.from(bytes),nameLength=b.readUInt16LE(26),start=30+nameLength+b.readUInt16LE(28),size=b.readUInt32LE(18);
 const data=b.subarray(start,start+size);
 assert.equal(b.readUInt32LE(0),0x04034b50);
 assert.equal(b.readUInt16LE(8),0,'niet gecomprimeerd');
 assert.equal(start%64,0,'USDZ-inhoud uitgelijnd op 64 bytes');
 if(zlib.crc32)assert.equal(b.readUInt32LE(14),zlib.crc32(data));
 const central=b.readUInt32LE(b.length-6);
 assert.equal(b.readUInt32LE(central),0x02014b50);assert.equal(b.readUInt32LE(central+42),0);
 return {name:b.toString('utf8',30,30+nameLength),text:data.toString('utf8')};
}
const points=text=>[...text.matchAll(/point3f\[\] points = \[(.*)\]/g)].map(m=>[...m[1].matchAll(/\(([^)]*)\)/g)].map(p=>p[1].split(',').map(Number)));
const size=list=>[0,1,2].map(i=>{const v=list.map(p=>p[i]);return Math.round((Math.max(...v)-Math.min(...v))*1e6)/1e6;});
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// Positief volume: alle vlakken wijzen naar buiten.
const volume=list=>Array.from({length:6},(_,f)=>list.slice(f*4,f*4+4)).reduce((s,[a,b,c,d])=>s+(dot(a,cross(b,c))+dot(a,cross(c,d)))/6,0);

test('proefblok is exact 1 × 1 × 1 meter, staat op de grond en is het meegeleverde bestand',()=>{
 const {name,text}=unpack(S.testBlockUSDZ());
 assert.equal(name,'design.usda');
 assert.match(text,/metersPerUnit = 1\n {4}upAxis = "Y"/);
 const [block]=points(text);
 assert.deepEqual(size(block),[1,1,1]);
 assert.equal(Math.min(...block.map(p=>p[1])),0);
 assert.ok(Math.abs(volume(block)-1)<1e-9);
 assert.deepEqual(Buffer.from(S.testBlockUSDZ()),fs.readFileSync(path.join(__dirname,'fixtures/ar-proefblok-1000mm.usdz')));
});
test('ontwerp staat op ware grootte, Y omhoog en voorkant naar de kijker; het project blijft ongewijzigd',()=>{
 const p=M.demoProject(),before=JSON.stringify(p),list=S.solids(p,M,D);
 const {text}=unpack(S.toUSDZ(p,M,D,{wood:'#ffffff',top:'#000000'}));
 const meshes=points(text),all=meshes.flat();
 assert.equal(meshes.length,list.length);
 const cad=list.flatMap(s=>s.corners),mm=i=>Math.round((Math.max(...cad.map(c=>c[i]))-Math.min(...cad.map(c=>c[i]))))/1000;
 assert.deepEqual(size(all),[mm(0),mm(2),mm(1)]);
 meshes.forEach(m=>assert.ok(volume(m)>0));
 assert.equal(Math.min(...all.map(v=>v[1])),0);
 // Het werkblad steekt voor verder over; voorkant = +Z.
 const top=meshes.at(-1);assert.ok(Math.abs(Math.max(...top.map(v=>v[2]))-Math.max(...all.map(v=>v[2])))<1e-9);
 assert.match(text,/diffuseColor = \(1, 1, 1\)/);assert.match(text,/diffuseColor = \(0, 0, 0\)/);
 assert.doesNotMatch(text,/NaN|Infinity|undefined/);
 assert.equal(JSON.stringify(p),before);
});
test('leeg ontwerp geeft een duidelijke fout',()=>{
 assert.throws(()=>S.toUSDZ(M.freeProject(),M,D),/Geen onderdelen/);
});
