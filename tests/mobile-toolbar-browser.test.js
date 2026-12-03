const test = require('node:test');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const {launch, sleep} = require('../tools/browser-check.js');

const page = pathToFileURL(path.resolve(__dirname, '../index.html')).href;
const browserAvailable = process.env.CHROME_BIN || process.env.GITHUB_ACTIONS;

test('smal scherm: gereedschapsbalk loopt niet onder de zoomknoppen en breekt labels niet af', {
  skip: browserAvailable ? false : 'Stel CHROME_BIN in om deze browsertest lokaal uit te voeren',
  timeout: 90000
}, async () => {
  const browser = await launch({mobile: true});
  try {
    await browser.goto(page);
    await browser.eval('localStorage.clear()');
    await browser.goto(page);
    await browser.click('#newFreeProject');
    await sleep(600);
    await browser.click('.phase-tab[data-phase="design"]');
    await sleep(400);
    const m = await browser.eval(`(()=>{
      const r=s=>document.querySelector(s).getBoundingClientRect();
      const bar=document.querySelector('.draw-controls');
      const labels=[...bar.querySelectorAll('.draw-control')].map(b=>({h:b.getBoundingClientRect().height,wrap:getComputedStyle(b).whiteSpace}));
      const draft=r('.draft-settings'),draw=r('.draw-controls'),zoom=r('.stage-tools'),scene=r('#scene'),help=r('#drawHelp');
      return {drawRight:draw.right,drawBottom:draw.bottom,zoomLeft:zoom.left,sceneRight:scene.right,draftTop:draft.top,
        scrolls:bar.scrollWidth>bar.clientWidth,labels,overflowY:getComputedStyle(bar).overflowX,helpTop:help.top,helpBottom:help.bottom,
        draftBottom:draft.bottom,pageWidth:document.documentElement.scrollWidth,viewport:innerWidth};
    })()`);
    assert.ok(m.drawRight <= m.zoomLeft, 'werkbalk loopt onder de zoomknoppen: ' + JSON.stringify(m));
    assert.ok(m.scrolls, 'werkbalk hoort te schuiven in plaats van af te breken');
    assert.equal(m.overflowY, 'auto');
    assert.ok(m.labels.every(l => l.wrap === 'nowrap' && l.h < 60), 'labels worden afgebroken');
    assert.ok(m.draftTop >= m.drawBottom - 2, 'rasterbalk overlapt de werkbalk');
    assert.ok(m.pageWidth <= m.viewport, 'horizontale paginascroll');
    assert.ok(m.helpTop >= m.draftBottom - 2, 'tekenhulp ligt onder de rasterbalk, niet onder de instellingenbalk onderin');
    assert.deepEqual(browser.errors(), []);
  } finally {
    await browser.close();
  }
});
