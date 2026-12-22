// Werkblad bovenop het frame, en handmatige framewijzigingen die bij hun balk blijven als het ontwerp verandert.
const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../model.js');

const clone=p=>JSON.parse(JSON.stringify(p));
const piece=(p,id)=>M.framePieces(p).find(b=>b.id===id);
const topRails=p=>M.framePieces(p).filter(b=>/^frame-rail-\d+-top/.test(b.id));
const change=(p,fn)=>{const before=clone(p);fn(p);p.width=M.expectedWidth(p);const lost=M.reflowFrameEdits(before,p);return {before,lost};};

test('standaard werkblad van 24 mm: frame en zaaglijst ongewijzigd (regels op hoogte - 125)',()=>{
  const p=M.demoProject();
  assert.equal(topRails(p)[0].y,825);
  assert.equal(piece(p,'frame-post-0-front').length,825);
});
test('bij elke toegestane werkbladdikte ligt het blad 1 mm boven het frame, zonder overlap of gat',()=>{
  for(const thickness of [10,18,24,30,40,80]){
    const p=M.demoProject();p.countertopSpec={...p.countertopSpec,thickness};
    const top=Math.max(...topRails(p).map(b=>{const x=M.beamBox(b);return x.y+x.h;}));
    assert.equal(M.countertopBox(p).y-top,1,`dikte ${thickness}`);
    assert.equal(M.countertopBox(p).y+thickness,p.height,`totale hoogte blijft gelijk bij ${thickness}`);
  }
});
test('dikker blad kort de staanders in de zaaglijst in',()=>{
  const thin=M.demoProject(),thick=M.demoProject();thick.countertopSpec={...thick.countertopSpec,thickness:40};
  assert.equal(piece(thick,'frame-post-0-front').length,piece(thin,'frame-post-0-front').length-16);
  assert.equal(M.boardPlan(thin).totalLength-M.boardPlan(thick).totalLength,16*8,'8 staanders, elk 16 mm korter');
});
test('zonder werkblad telt de dikte niet mee',()=>{
  const p=M.demoProject();p.countertop=false;p.countertopSpec={...p.countertopSpec,thickness:80};
  assert.equal(topRails(p)[0].y,825);
});
test('opening voor apparaten en fronten volgt een dikker blad',()=>{
  const p=M.demoProject();
  assert.equal(M.openingHeight(p),625);
  p.countertopSpec={...p.countertopSpec,thickness:40};
  assert.equal(M.openingHeight(p),609);
});
test('verplaatste achterstaander blijft bij de achterkant als de diepte verandert',()=>{
  const p=M.demoProject();
  M.moveBeams(p,[{type:'frame',id:'frame-post-3-back'}],{x:0,y:0,z:-20});
  change(p,q=>{q.depth=600;});
  const b=piece(p,'frame-post-3-back');
  assert.equal(b.z,600-100-20);
  assert.equal(b.x,piece({...p,frameEdits:{}},'frame-post-3-back').x);
});
test('ingekorte ligger houdt zijn verschil als de module breder wordt',()=>{
  const p=M.demoProject();
  M.editFrameBeam(p,'frame-rail-1-bottom-front',{length:580});          // standaard 600
  change(p,q=>{q.modules[1].width=700;});
  assert.equal(piece(p,'frame-rail-1-bottom-front').length,680);
});
test('na verwijderen van de eerste module blijft de wijziging bij dezelfde staander',()=>{
  const p=M.demoProject();
  M.editFrameBeam(p,'frame-post-2-front',{z:40,name:'Mijn staander'});  // tussen koelkast en kamado
  change(p,q=>{q.modules.splice(0,1);});
  assert.equal(piece(p,'frame-post-1-front').name,'Mijn staander');
  assert.equal(piece(p,'frame-post-1-front').z,40);
  assert.equal(Object.keys(p.frameEdits).length,1);
});
test('verwijderde module: wijzigingen aan haar liggers vervallen en worden geteld',()=>{
  const p=M.demoProject();
  M.editFrameBeam(p,'frame-rail-0-bottom-front',{length:400});
  M.editFrameBeam(p,'frame-rail-1-bottom-front',{name:'Koelkastligger'});
  const {lost}=change(p,q=>{q.modules.splice(0,1);});
  assert.equal(lost,1);
  assert.deepEqual(Object.keys(p.frameEdits),['frame-rail-0-bottom-front']);
  assert.equal(piece(p,'frame-rail-0-bottom-front').name,'Koelkastligger');
});
test('modules wisselen: wijziging aan een ligger en uitschakelen verhuizen met de module mee',()=>{
  const p=M.demoProject();
  M.editFrameBeam(p,'frame-rail-0-top-back',{disabled:true});
  const {lost}=change(p,q=>{[q.modules[0],q.modules[1]]=[q.modules[1],q.modules[0]];});
  assert.equal(lost,0);
  assert.deepEqual(Object.keys(p.frameEdits),['frame-rail-1-top-back']);
  assert.equal(piece(p,'frame-rail-1-top-back'),undefined);
});
test('zonder maatwijziging of bij eigen framebewerking verandert reflow niets',()=>{
  const p=M.demoProject();M.editFrameBeam(p,'frame-post-0-front',{x:10});
  const before=clone(p);assert.equal(M.reflowFrameEdits(before,p),0);assert.deepEqual(p.frameEdits,before.frameEdits);
  const q=clone(p);q.depth=600;M.editFrameBeam(q,'frame-post-0-front',{x:30});
  assert.equal(M.reflowFrameEdits(before,q),0);assert.equal(q.frameEdits['frame-post-0-front'].x,30,'expliciete bewerking wint');
});
test('herladen en importeren van een herplaatste wijziging geeft dezelfde geometrie',()=>{
  const p=M.demoProject();M.editFrameBeam(p,'frame-post-2-back',{z:700});
  change(p,q=>{q.modules.splice(0,1);q.depth=900;});
  const again=M.normalizeProject(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(M.framePieces(again),M.framePieces(p));
});
