const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {launch}=require('../tools/browser-check.js');

for(const mobile of [false,true])test(`AR-venster biedt ontwerp en proefblok als USDZ (${mobile?'mobiel':'desktop'})`,{
  skip:!process.env.GITHUB_ACTIONS&&!process.env.CHROME_BIN,timeout:90000
},async()=>{
  const browser=await launch({mobile});
  try{
    await browser.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await browser.click('#welcomeTemplates [data-proj="template:0"]');
    await browser.click('#quickApply');
    await browser.click(mobile?'[data-mobile="cutlist"]':'[data-action="openCutlist"], #openCutlist');
    await browser.eval(`window.__blobs=[];const make=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{window.__blobs.push(b);return make(b);};`);
    await browser.click('#showAR');
    for(const id of ['arDesign','arTestBlock']){
      assert.equal(await browser.eval(`(()=>{const a=document.querySelector('#${id}');return a.rel==='ar'&&a.children.length===1&&a.firstElementChild.tagName==='IMG'&&a.getClientRects().length>0&&a.href.startsWith('blob:')&&a.href.endsWith('#allowsContentScaling=0')})()`),true,id);
    }
    assert.equal(await browser.eval('window.__blobs.map(b=>b.type).join()'),'model/vnd.usdz+zip,model/vnd.usdz+zip');
    assert.match(await browser.eval('window.__blobs[0].text()'),/^PK[\s\S]*#usda 1\.0[\s\S]*def Mesh "part_2"/);
    assert.deepEqual(browser.errors(),[]);
  }finally{await browser.close();}
});
