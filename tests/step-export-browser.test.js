const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {launch}=require('../tools/browser-check.js');

for(const mobile of [false,true])test(`STEP-knop in zaaglijst levert een bestand (${mobile?'mobiel':'desktop'})`,{
  skip:!process.env.GITHUB_ACTIONS&&!process.env.CHROME_BIN,timeout:90000
},async()=>{
  const browser=await launch({mobile});
  try{
    await browser.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await browser.click('#welcomeTemplates [data-proj="template:0"]');
    await browser.click('#roomContinue');
    await browser.click(mobile?'[data-mobile="cutlist"]':'[data-action="openCutlist"], #openCutlist');
    assert.equal(await browser.eval("document.querySelector('#stepExport').getClientRects().length>0"),true);
    await browser.eval(`window.__blobs=[];const make=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{window.__blobs.push(b);return make(b);};
      HTMLAnchorElement.prototype.click=function(){window.__file=this.download;};`);
    await browser.click('#stepExport');
    assert.match(await browser.eval('window.__file'),/\.step$/);
    const text=await browser.eval('window.__blobs.at(-1).text()');
    assert.ok(text.startsWith('ISO-10303-21;'));
    assert.match(text,/MANIFOLD_SOLID_BREP\('D-001 /);
    assert.deepEqual(browser.errors(),[]);
  }finally{await browser.close();}
});
