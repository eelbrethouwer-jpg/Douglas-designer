const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {launch}=require('../tools/browser-check.js');
const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const active="(()=>{const i=JSON.parse(localStorage.getItem('douglas-designer-projects-v1'));return JSON.parse(localStorage.getItem('douglas-designer-project-v1:'+i.activeId));})()";
const shown=s=>`Boolean(document.querySelector(${JSON.stringify(s)})?.getClientRects().length)`;
const skip=!process.env.GITHUB_ACTIONS&&!process.env.CHROME_BIN;

test('snel ontwerpen: eigen maten komen direct in het ontwerp',{skip,timeout:90000},async()=>{
 const b=await launch({mobile:true});
 try{
  await b.goto(url);
  await b.click('#welcomeTemplates [data-proj="template:0"]');
  assert.equal(await b.eval(shown('#quickApply')),true);
  assert.equal(await b.eval(shown('#printBtn')),false);
  await b.eval("document.querySelector('#quickWidth').value=3200;document.querySelector('#quickDepth').value=700;document.querySelector('#quickHeight').value=900");
  await b.click('#quickApply');
  const p=await b.eval(active);
  assert.deepEqual([p.width,p.depth,p.height],[3200,700,900]);
  assert.equal(await b.eval(shown('#modalBackdrop')),false);
  // Een volgend venster heeft zijn knoppen weer.
  await b.click('[data-mobile="cutlist"]');
  assert.equal(await b.eval(shown('#printBtn')),true);
  assert.deepEqual(b.errors(),[]);
 }finally{await b.close();}
});

test('per balk tekenen opent een leeg project in tekenstand',{skip,timeout:90000},async()=>{
 const b=await launch({mobile:true});
 try{
  await b.goto(url);
  await b.click('#newFreeProject');
  assert.equal(await b.eval(shown('#quickApply')),false);
  assert.equal(await b.eval("document.querySelector('#drawTool').getAttribute('aria-pressed')"),'true');
  assert.match(await b.eval("document.querySelector('#toolsToggle').textContent"),/Stop tekenen/);
  assert.equal((await b.eval(active)).modules.length,0);
  assert.deepEqual(b.errors(),[]);
 }finally{await b.close();}
});
