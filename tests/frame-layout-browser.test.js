const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {launch}=require('../tools/browser-check.js');

test('in de app: aangepaste framebalk blijft bij zijn staander als een module verschuift; ongedaan maken herstelt', {
  skip: !process.env.GITHUB_ACTIONS && !process.env.CHROME_BIN,
  timeout: 90000
}, async ()=>{
  const browser=await launch();
  try {
    await browser.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await browser.click('#welcomeTemplates [data-proj="template:0"]');
    await browser.click('#quickApply');
    // Alle opgeslagen projecten met modules; het geopende startontwerp is de dubbele kamado (diepte 900, achterstaander standaard op z=800).
    const edits=()=>browser.eval("JSON.stringify(DouglasActiveProjectForTest())");
    await browser.eval("window.DouglasActiveProjectForTest=()=>Object.values(localStorage).map(v=>{try{return JSON.parse(v)}catch{return null}}).find(p=>p&&Array.isArray(p.modules)&&/Dubbele kamado/.test(p.name)).frameEdits");
    const set=(selector,value)=>browser.eval(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await browser.click('.side-tab[data-panel="beams"], [data-panel="beams"]');
    await browser.eval("document.querySelector('[data-select-frame=\"frame-post-0-back\"]').click()");
    await set('[data-edit="z"]','780');
    assert.deepEqual(JSON.parse(await edits()),{'frame-post-0-back':{z:780}});
    await set('#projectDepth','700');
    assert.deepEqual(JSON.parse(await edits()),{'frame-post-0-back':{z:580}},'20 mm vóór de standaardplek bij diepte 700');
    await browser.click('#undoBtn');
    assert.deepEqual(JSON.parse(await edits()),{'frame-post-0-back':{z:780}});
    assert.deepEqual(browser.errors(),[]);
  } finally { await browser.close(); }
});
