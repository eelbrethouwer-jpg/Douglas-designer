const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {launch}=require('../tools/browser-check.js');
const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const settle='new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))';

// Deel van het scherm waar het tekenvlak bovenop ligt, en bedieningen kleiner dan 44 punten.
const measure=`(()=>{let hit=0,all=0;for(let y=2;y<innerHeight;y+=4)for(let x=2;x<innerWidth;x+=4){all++;if(document.elementFromPoint(x,y)?.id==='scene')hit++;}
 const small=[...document.querySelectorAll('button,select,input')].filter(e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height)return false;
  const t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return t&&e.contains(t)&&(r.width<44||r.height<44);}).map(e=>e.id||e.textContent.trim());
 return {free:Math.round(100*hit/all),small,scroll:document.documentElement.scrollHeight-innerHeight};})()`;
const visible=s=>`Boolean(document.querySelector(${JSON.stringify(s)})?.getClientRects().length)`;

for(const [width,height] of [[390,664],[375,553],[390,844]])test(`mobiel ontwerpscherm ${width}×${height}: ruimte om te tekenen`,{
 skip:!process.env.GITHUB_ACTIONS&&!process.env.CHROME_BIN,timeout:90000
},async()=>{
 const b=await launch({mobile:true});
 try{
  await b.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:2,mobile:true});
  await b.goto(url);
  await b.click('#welcomeTemplates [data-proj="template:0"]');
  await b.click('#roomContinue');await b.eval(settle);
  const m=await b.eval(measure);
  assert.ok(m.free>=60,'vrij tekenvlak '+m.free+'%');
  assert.deepEqual(m.small,[]);
  assert.equal(m.scroll,0,'de pagina scrolt niet');
  for(const s of ['#drawTool','#planTool','.phase-nav','#gridSize'])assert.equal(await b.eval(visible(s)),false,s);

  await b.click('#toolsToggle');await b.eval(settle);
  for(const s of ['#drawTool','#planTool','#scanTool','#measureTool','#backdropTool','.phase-nav','#gridSize','#sketchGridVisible'])
   assert.equal(await b.eval(visible(s)),true,s);
  // Tekenen kiezen sluit het paneel; dezelfde knop stopt het tekenen weer.
  await b.click('#drawTool');await b.eval(settle);
  assert.equal(await b.eval(visible('#drawTool')),false);
  assert.match(await b.eval("document.querySelector('#toolsToggle').textContent"),/Stop tekenen/);
  await b.click('#toolsToggle');await b.eval(settle);
  assert.match(await b.eval("document.querySelector('#toolsToggle').textContent"),/Meer/);
  assert.equal(await b.eval("document.querySelector('#drawTool').getAttribute('aria-pressed')"),'false');
  // De selectiebalk mag de hoofdknoppen niet bedekken.
  await b.eval("document.querySelector('#selectionStrip').classList.remove('hidden')");await b.eval(settle);
  for(const s of ['#quickModuleBtn','#quickBeamBtn','#toolsToggle'])
   assert.equal(await b.eval(`(()=>{const e=document.querySelector('${s}'),r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));})()`),true,s);
  assert.deepEqual(b.errors(),[]);
 }finally{await b.close();}
});

test('desktop houdt fasetabs en werkbalken zichtbaar',{skip:!process.env.GITHUB_ACTIONS&&!process.env.CHROME_BIN,timeout:90000},async()=>{
 const b=await launch();
 try{
  await b.goto(url);await b.click('#demoProject');await b.eval(settle);
  for(const s of ['.phase-nav','#drawTool','#gridSize'])assert.equal(await b.eval(visible(s)),true,s);
  assert.equal(await b.eval(visible('#toolsToggle')),false);
 }finally{await b.close();}
});
