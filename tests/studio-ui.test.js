const SketchGrid=require('../sketch-grid.js');
const Room=require('../room-space.js');
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const M=require('../model.js'),D=require('../drafting.js');
function start(){
 const nodes=new Map(),events=new Map(),storage=new Map();
 const ctx={beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},arc(){},roundRect(){},clearRect(){},setTransform(){},fillText(){},save(){},restore(){},closePath(){},measureText(t){return {width:String(t).length*6}}};
 const node=id=>{if(!nodes.has(id))nodes.set(id,{id,dataset:{},style:{},innerHTML:'',textContent:'',value:'5',checked:false,firstChild:{textContent:''},width:0,height:0,classList:{add(){},remove(){},toggle(){return false}},setAttribute(){},getContext(){return ctx},getBoundingClientRect(){return {width:900,height:550,left:0,top:0,right:900,bottom:550}},addEventListener(n,f){events.set(id+':'+n,f)},setPointerCapture(){},scrollIntoView(){},click(){}});return nodes.get(id)};
 const document={querySelector:node,querySelectorAll(){return []},addEventListener(n,f){events.set('document:'+n,f)},activeElement:{tagName:'BODY'},body:{classList:{add(){},remove(){}}},createElement(){return node('new')}};
 const window={DouglasModel:M,DouglasProjects:require('../projects.js'),DouglasShare:require('../share.js'),DouglasRoom:Room,DouglasSketchGrid:SketchGrid,DouglasDrafting:D,DouglasRoomStudio:{mount(api){this.api=api},refresh(){}},innerWidth:1440,devicePixelRatio:1,addEventListener(n,f){events.set('window:'+n,f)},print(){},confirm(){return true}};
 const context={window,document,localStorage:{getItem(k){return storage.get(k)||null},setItem(k,v){storage.set(k,v)}},navigator:{},location:{protocol:'file:'},Intl,Map,Math,JSON,Date,console,setTimeout,clearTimeout,Blob,URL:{createObjectURL(){return 'blob:test'},revokeObjectURL(){}},confirm(){return true}};
 const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
 const probe=src.replace(/\}\)\(\);\s*$/,String.raw`window.__test={setView,toScreen,setSelected,getProject:()=>project,setRoomMove,get camera(){return camera},get mode(){return drawMode},get grid(){return gridSize},get magnet(){return magnetEnabled}};})();`);
 assert.notEqual(probe,src);
 vm.runInNewContext(probe,context,{timeout:10000});
 const click=id=>events.get('document:click')({target:{id,dataset:{},closest(sel){return sel==='button'?this:null;}}});
 const pt=(x,y)=>({pointerId:1,offsetX:x,offsetY:y,clientX:x,clientY:y});
 return {events,nodes,storage,api:window.__test,room:window.DouglasRoomStudio.api,click,pt};
}
test('studio initializes drafting precision and direct controls',()=>{
 const h=start();
 assert.equal(h.api.grid,5);assert.equal(h.api.magnet,true);
 h.events.get('#gridSize:change')({target:{value:'25'}});
 assert.equal(h.api.grid,25);
 h.click('magnetToggle');assert.equal(h.api.magnet,false);
 h.click('magnetToggle');assert.equal(h.api.magnet,true);
});
test('hotkeys activate 2D drawing, select and orthographic views',()=>{
 const h=start();h.click('demoProject');
 const down=h.events.get('window:keydown');
 down({key:'b',ctrlKey:false,metaKey:false,altKey:false});
 assert.equal(h.api.mode,true);
 down({key:'v',ctrlKey:false,metaKey:false,altKey:false});
 assert.equal(h.api.mode,false);
 down({key:'4',ctrlKey:false,metaKey:false,altKey:false});
 assert.ok(h.api.camera.pitch < -1.5);
});
test('2D Shift+drag pans the drawing rather than orbiting; plain drag on empty space is a selection frame',()=>{
 const h=start();h.click('newFreeProject');h.click('selectTool');
 const before=h.api.toScreen([250,250,0]),yaw=h.api.camera.yaw;
 h.events.get('#scene:pointerdown')({...h.pt(150,270),shiftKey:true});
 h.events.get('#scene:pointermove')(h.pt(195,305));
 h.events.get('#scene:pointerup')(h.pt(195,305));
 const after=h.api.toScreen([250,250,0]);
 assert.ok(Math.abs(after.x-before.x-45)<.01);
 assert.ok(Math.abs(after.y-before.y-35)<.01);
 assert.equal(h.api.camera.yaw,yaw);
});
test('3D dragging empty canvas still orbits the kitchen',()=>{
 const h=start();
 const before=h.api.camera.yaw;
 h.events.get('#scene:pointerdown')(h.pt(100,200));
 h.events.get('#scene:pointermove')(h.pt(155,240));
 h.events.get('#scene:pointerup')(h.pt(155,240));
 assert.notEqual(h.api.camera.yaw,before);
});
test('drawn beam obeys current grid and remains in the cut list',()=>{
 const h=start();h.click('newFreeProject');
 h.events.get('#gridSize:change')({target:{value:'25'}});
 h.events.get('#scene:pointerdown')(h.pt(300,250));
 h.events.get('#scene:pointermove')(h.pt(490,250));
 h.events.get('#scene:pointerup')(h.pt(490,250));
 const saved=require('./helpers/active-project.js')(h.storage);
 assert.equal(saved.beams.length,1);
 assert.equal(saved.beams[0].length%25,0);
 assert.equal(M.boardPlan(saved).pieces,1);
});

test('top view drag moves entire kitchen in room coordinates without changing the cutlist',()=>{
 const h=start(),p=h.api.getProject(),before=M.boardPlan(p).totalLength;
 p.room.enabled=true;
 const x=p.room.placement.x,z=p.room.placement.z;
 assert.equal(h.api.setRoomMove(true),true);
 h.events.get('#scene:pointerdown')(h.pt(300,240));
 h.events.get('#scene:pointermove')(h.pt(370,295));
 h.events.get('#scene:pointerup')(h.pt(370,295));
 assert.ok(p.room.placement.x!==x||p.room.placement.z!==z,'placement changed');
 assert.equal(M.boardPlan(p).totalLength,before);
 const stored=require('./helpers/active-project.js')(h.storage);
 assert.equal(stored.room.placement.x,p.room.placement.x);
});

test('SketchUp style Shift-drag pans the live 3D view without changing geometry',()=>{
 const h=start(),before=h.api.camera.panX;
 const p=h.pt(120,160);p.shiftKey=true;
 h.events.get('#scene:pointerdown')(p);
 const next=h.pt(177,198);next.shiftKey=true;
 h.events.get('#scene:pointermove')(next);
 h.events.get('#scene:pointerup')(next);
 assert.equal(h.api.camera.panX-before,57);
 assert.equal(h.api.camera.panY,38);
});

test('real app commit passes its live project to room photo and material callbacks',()=>{
 const h=start(),before=M.boardPlan(h.api.getProject()).totalLength;
 h.room.commit(p=>{
   p.room.width=5800;
   p.room.enabled=true;
   p.room.photo='data:image/jpeg;base64,AQ==';
   p.style=Room.normalizeStyle({...p.style,top:'top-2',wood:'wood-3'});
 });
 const saved=require('./helpers/active-project.js')(h.storage);
 assert.equal(saved.room.width,5800);
 assert.equal(saved.room.enabled,true);
 assert.equal(saved.style.top,'top-2');
 assert.equal(saved.room.photo,'data:image/jpeg;base64,AQ==');
 assert.equal(M.boardPlan(saved).totalLength,before);
 h.click('undoBtn');assert.equal(h.api.getProject().room.enabled,false);
 h.click('redoBtn');assert.equal(h.api.getProject().room.width,5800);
});
test('Sketch Studio grid controls persist and perspective/parallel changes on-screen projection',()=>{
 const h=start(),before=h.api.toScreen([0,0,0]);
 h.events.get('#sketchParallel:click')();
 const after=h.api.toScreen([0,0,0]);
 assert.notEqual(before.x,after.x);
 assert.match(h.nodes.get('#sketchParallel').textContent,/Parallel/);
 h.events.get('#sketchGridStep:change')({target:{value:'50'}});
 h.events.get('#sketchAxes:change')({target:{checked:false}});
 const settings=JSON.parse(h.storage.get('douglas-designer-sketch-grid-v1'));
 assert.equal(settings.step,50);
 assert.equal(settings.axes,false);
 assert.equal(settings.parallel,true);
});
test('muiswiel zoomt naar de aanwijzer toe: het punt eronder blijft op zijn plek; bereik loopt tot 12x',()=>{
 const h=start();h.click('newFreeProject');h.api.setView('front');
 const P=[500,300,0],s0=h.api.toScreen(P);
 const wheel=(dy,x,y)=>h.events.get('#scene:wheel')({deltaY:dy,offsetX:x,offsetY:y,preventDefault(){}});
 wheel(-100,s0.x,s0.y);
 assert.ok(h.api.camera.zoom>1.05,'zoomt in');
 const s1=h.api.toScreen(P);
 assert.ok(Math.abs(s1.x-s0.x)<.01&&Math.abs(s1.y-s0.y)<.01,'punt onder de aanwijzer verschoof');
 // uitzoomen rond hetzelfde punt: ook stabiel
 wheel(100,s0.x,s0.y);
 const s2=h.api.toScreen(P);
 assert.ok(Math.abs(s2.x-s0.x)<.01&&Math.abs(s2.y-s0.y)<.01);
 // een ander punt dan het midden: het verschuift niet bij zoomen op een willekeurige plek
 wheel(-100,s0.x+120,s0.y-80);
 const w=h.api.toScreen([500,300,0]);
 assert.ok(Math.hypot(w.x-s0.x,w.y-s0.y)>1,'zoom rond een ander punt verplaatst het beeld');
 for(let i=0;i<60;i++)wheel(-120,300,250);
 assert.ok(h.api.camera.zoom<=12.0001&&h.api.camera.zoom>4,'maximum is 12x');
 for(let i=0;i<120;i++)wheel(120,300,250);
 assert.ok(h.api.camera.zoom>=.35-1e-9);
});
test('beeld herstellen (⟳) blijft in het huidige aanzicht en herstelt zoom en positie',()=>{
 const h=start();h.click('newFreeProject');h.api.setView('front');
 h.events.get('#scene:wheel')({deltaY:-100,offsetX:100,offsetY:100,preventDefault(){}});
 h.click('resetView');
 assert.equal(h.api.camera.zoom,1);assert.equal(h.api.camera.panX,0);assert.equal(h.api.camera.yaw,0);
});
test('leeg of ongeldig inspectorveld verandert de balk niet; lengte buiten bereik wordt gemeld',()=>{
 const h=start();h.click('newFreeProject');h.api.setView('front');
 h.events.get('#scene:pointerdown')(h.pt(300,250));h.events.get('#scene:pointermove')(h.pt(490,250));h.events.get('#scene:pointerup')(h.pt(490,250));
 const b=()=>h.api.getProject().beams[0],before=JSON.stringify(b());
 const change=(edit,value)=>h.events.get('#inspector:change')({target:{dataset:{edit},value}});
 for(const edit of ['length','x','y','z']){change(edit,'');change(edit,'  ');change(edit,'abc');}
 assert.equal(JSON.stringify(b()),before,'leeg veld mag niets op 0 of 50 zetten');
 assert.match(h.nodes.get('#toast').textContent,/Vul een getal in/);
 change('length','99999');
 assert.equal(b().length,6500);
 assert.match(h.nodes.get('#toast').textContent,/tussen 50 en 6500 mm liggen; aangepast naar 6500 mm/);
 change('length','700');assert.equal(b().length,700);
});
test('leeg paneelveld zet maat of positie niet op 0',()=>{
 const h=start();h.click('newFreeProject');
 const p=h.api.getProject();p.panels=M.normalizePanels([{id:'pn1',kind:'cladding',x:100,y:200,z:50,w:900,h:700,d:20}]);
 h.api.setSelected('panel','pn1');
 const before=JSON.stringify(h.api.getProject().panels);
 for(const edit of ['x','y','z','w','h','d'])h.events.get('#inspector:change')({target:{dataset:{edit},value:''}});
 assert.equal(JSON.stringify(h.api.getProject().panels),before);
 h.events.get('#inspector:change')({target:{dataset:{edit:'w'},value:'1200'}});
 assert.equal(h.api.getProject().panels[0].w,1200);
});
test('pijltoetsen verplaatsen de geselecteerde balk 5 mm (Shift 50 mm) in de schermrichting en vormen samen één undo-stap',()=>{
 const h=start();h.click('newFreeProject');h.api.setView('front');
 const down=h.events.get('window:keydown');
 const key=(k,extra={})=>{let prevented=false;down({key:k,ctrlKey:false,metaKey:false,altKey:false,shiftKey:false,preventDefault(){prevented=true},...extra});return prevented;};
 const beam=()=>h.api.getProject().beams[0];
 // zonder selectie doen pijltoetsen niets en blokkeren ze het scrollen niet
 assert.equal(key('ArrowRight'),false);
 h.events.get('#scene:pointerdown')(h.pt(300,250));
 h.events.get('#scene:pointermove')(h.pt(490,250));
 h.events.get('#scene:pointerup')(h.pt(490,250));
 assert.equal(h.api.getProject().beams.length,1);
 const x0=beam().x,y0=beam().y,z0=beam().z,undo0=h.api.undoCount?.();
 assert.equal(key('ArrowRight'),true);
 assert.equal(beam().x,x0+5);
 key('ArrowRight',{shiftKey:true});
 assert.equal(beam().x,x0+55);
 key('ArrowLeft');key('ArrowLeft');
 assert.equal(beam().x,x0+45);
 key('ArrowUp');assert.equal(beam().y,y0+5);
 key('ArrowDown',{shiftKey:true});assert.equal(beam().y,y0-45);
 key('PageUp');assert.equal(beam().z,z0+5);
 // één undo herstelt alle snelle opeenvolgende pijlstappen
 down({key:'z',ctrlKey:true,metaKey:false,altKey:false,shiftKey:false,preventDefault(){}});
 assert.equal(beam().x,x0);assert.equal(beam().y,y0);assert.equal(beam().z,z0);
});
test('pijltoetsen in zijaanzicht verplaatsen in de diepte (z), niet onzichtbaar in x',()=>{
 const h=start();h.click('newFreeProject');h.api.setView('front');
 h.events.get('#scene:pointerdown')(h.pt(300,250));h.events.get('#scene:pointermove')(h.pt(490,250));h.events.get('#scene:pointerup')(h.pt(490,250));
 h.api.setView('side');
 const down=h.events.get('window:keydown'),b=()=>h.api.getProject().beams[0],x0=b().x,z0=b().z;
 down({key:'ArrowRight',ctrlKey:false,metaKey:false,altKey:false,shiftKey:false,preventDefault(){}});
 assert.equal(b().x,x0);assert.equal(Math.abs(b().z-z0),5);
});
