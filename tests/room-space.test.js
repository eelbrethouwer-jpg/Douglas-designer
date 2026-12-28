const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../room-space.js');
const M=require('../model.js');

test('existing projects obtain a disabled room and validated style without changing cutlist',()=>{
 const p=M.demoProject(),before=JSON.stringify(M.boardPlan(p).groups);
 const r=R.normalizeRoom(undefined,p),style=R.normalizeStyle(undefined);
 assert.equal(r.enabled,false);assert.equal(r.width,4500);
 assert.equal(style.wood,'wood-0');assert.equal(style.top,'top-0');
 assert.equal(JSON.stringify(M.boardPlan(p).groups),before);
});
test('room measurements and external photo data are validated',()=>{
 const p=M.demoProject();
 let room=R.normalizeRoom({enabled:true,width:-200,depth:900000,height:0,photo:'javascript:alert(1)',corners:[[0,0],[2,1],[.3,.2]]},p);
 assert.equal(room.width,1200);assert.equal(room.depth,20000);assert.equal(room.height,1200);
 assert.equal(room.photo,null);assert.equal(room.corners.length,2);
 room=R.normalizeRoom({placement:{rotation:17,x:NaN,z:1e10}},p);
 assert.equal(room.placement.rotation,0);assert.ok(Number.isFinite(room.placement.x));
 assert.equal(room.placement.z,20000);
});
test('project placement rotates orthogonally and retains measured kitchen lengths',()=>{
 const p=M.demoProject();
 const room=R.normalizeRoom({enabled:true,placement:{x:100,z:200,rotation:90}},p);
 const p0=R.transformKitchen([0,0,0],p,room),p1=R.transformKitchen([p.width,0,p.depth],p,room);
 assert.deepEqual(p0,[100,0,200+p.width]);assert.deepEqual(p1,[100+p.depth,0,200]);
 assert.equal(R.orientation(p,room).width,p.depth);
 assert.equal(R.orientation(p,room).depth,p.width);
});
test('collision warnings report position and height separately',()=>{
 const p=M.demoProject();
 let r=R.normalizeRoom({enabled:true,width:1800,depth:1500,height:1200,placement:{x:100,z:200}},p);
 assert.ok(R.warnings(p,r).some(w=>w.includes('buiten')));
 assert.equal(R.warnings(p,{...r,enabled:false}).length,0);
 r=R.normalizeRoom({enabled:true,width:4000,depth:4000,height:1200,placement:{x:100,z:200}},p);
 assert.equal(R.warnings(p,r).length,0);
 r.height=800;assert.ok(R.warnings(p,r).some(w=>w.includes('hoger')));
});
test('floor reference corner mapping uses correct corner ordering',()=>{
 const corners=[[0,1],[1,1],[1,0],[0,0]];
 assert.deepEqual(R.floorMap(0,0,corners),corners[0]);
 assert.deepEqual(R.floorMap(1,0,corners),corners[1]);
 assert.deepEqual(R.floorMap(1,1,corners),corners[2]);
 assert.deepEqual(R.floorMap(0,1,corners),corners[3]);
 assert.deepEqual(R.floorMap(.5,.5,corners),[.5,.5]);
});
test('catalogue contains exactly 66 variants and malicious ids cannot change a material',()=>{
 const count=Object.values(R.palettes).reduce((a,v)=>a+v.length,0)+Object.values(R.components).reduce((a,v)=>a+v.length,0);
 assert.equal(count,66);
 assert.equal(R.normalizeStyle({wood:'unknown'}).wood,'wood-0');
 assert.equal(R.colorOf('wood','invalid'),R.palettes.wood[0].color);
});

test('obstacles are optional for old rooms and preserve valid millimetres across normalization',()=>{
 const p=M.demoProject(),legacy=R.defaultRoom(p);
 assert.deepEqual(R.normalizeRoom(legacy,p),legacy);
 const item={id:'pilaar',name:' Pilaar ',width:213,depth:277,height:1803,x:117,z:203};
 const raw={...legacy,obstacles:[null,{...item,id:''},item,{...item,name:'Duplicaat'}]};
 const room=R.normalizeRoom(raw,p);
 assert.deepEqual(room.obstacles,[{...item,name:'Pilaar'}]);
 assert.deepEqual(R.normalizeRoom(room,p),room);
 assert.equal(R.obstacleOutside(room.obstacles[0],room),false);
 assert.equal(R.obstacleOutside({...item,x:room.width-10},room),true);
 assert.equal(R.obstacleOutside({...item,height:room.height+1},room),true);
 assert.equal(raw.obstacles[2].name,' Pilaar ');
});

// Synthetic pinhole camera: stands 1.6 m high, 2.5 m in front of a 4500 x 3200 mm floor.
function photographFloor(x,z){
 const tilt=0.4,dx=x-1800,dy=-1600,dz=z+2500;
 const down=-dy*Math.cos(tilt)-dz*Math.sin(tilt),ahead=-dy*Math.sin(tilt)+dz*Math.cos(tilt);
 return [0.5+0.7*dx/ahead,0.5+0.9*down/ahead];
}
test('photo overlay follows camera perspective for floor points between the marked corners',()=>{
 const width=4500,depth=3200;
 const corners=[[0,0],[width,0],[width,depth],[0,depth]].map(([x,z])=>photographFloor(x,z));
 for(const [u,v] of [[0,0],[1,0],[1,1],[0,1],[.5,.5],[.25,.75],[.8,.2],[1.05,-.02]]){
  const got=R.floorMap(u,v,corners),want=photographFloor(u*width,v*depth);
  assert.ok(Math.hypot(got[0]-want[0],got[1]-want[1])<1e-9,`floor point ${u},${v}: ${got} != ${want}`);
 }
});
test('crossed or collapsed floor corners still give finite overlay points',()=>{
 for(const corners of [[[0,1],[1,0],[1,1],[0,0]],[[0,0],[.5,0],[1,0],[0,1]],[[.5,.5],[.5,.5],[.5,.5],[.5,.5]]])
  for(const [u,v] of [[0,0],[.5,.5],[1,1]])assert.ok(R.floorMap(u,v,corners).every(Number.isFinite));
});
