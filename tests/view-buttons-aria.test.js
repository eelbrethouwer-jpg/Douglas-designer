const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const views=['3d','front','side','top','bottom'];

function fakeButton(view){
  const classes=new Set(),attributes={};
  return {dataset:{view},attributes,classes,
    classList:{toggle(n,on){on?classes.add(n):classes.delete(n);},remove(n){classes.delete(n);}},
    setAttribute(n,v){attributes[n]=v;}};
}
function pressed(buttons){return buttons.filter(b=>b.attributes['aria-pressed']==='true').map(b=>b.dataset.view);}

test('de startpagina meldt 3D als gekozen aanzicht',()=>{
  for(const view of views){
    const tag=html.match(new RegExp('<button class="view-btn[^"]*" data-view="'+view+'"[^>]*>'));
    assert.ok(tag,'knop ontbreekt: '+view);
    assert.match(tag[0],new RegExp('aria-pressed="'+(view==='3d')+'"'));
  }
});

test('aria-pressed volgt het gekozen aanzicht en is bij vrij draaien overal false',()=>{
  const setViewLine=app.split('\n').find(line=>line.startsWith('function setView(v)'));
  const orbit=app.match(/currentView='custom';(Array\.from\(document\.querySelectorAll\('\.view-btn'\)\)\.forEach\(.*?\}\);)draw\(\)/);
  assert.ok(setViewLine&&orbit,'productiecode voor aanzichtknoppen niet gevonden');
  const buttons=views.map(fakeButton);
  const context=vm.createContext({Math,Array,String,draw(){},$$(){return buttons;},document:{querySelectorAll(){return buttons;}}});
  vm.runInContext(`const camera={yaw:0,pitch:0}; let currentView='3d'; ${setViewLine}`,context);
  for(const view of views){
    vm.runInContext(`setView('${view}')`,context);
    assert.deepEqual(pressed(buttons),[view]);
    for(const b of buttons)assert.equal(b.attributes['aria-pressed'],String(b.classes.has('selected')));
  }
  vm.runInContext(orbit[1],context);
  assert.deepEqual(pressed(buttons),[]);
  for(const b of buttons)assert.equal(b.attributes['aria-pressed'],'false');
});
