const test = require('node:test');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const {launch, sleep} = require('../tools/browser-check.js');

const page = pathToFileURL(path.resolve(__dirname, '../index.html')).href;
const browserAvailable = process.env.CHROME_BIN || process.env.GITHUB_ACTIONS;
const active = "(()=>{const ix=JSON.parse(localStorage.getItem('douglas-designer-projects-v1'));return JSON.parse(localStorage.getItem('douglas-designer-project-v1:'+ix.activeId));})()";
const key = (k, extra = {}) => `window.dispatchEvent(new KeyboardEvent('keydown',${JSON.stringify({key: k, bubbles: true, ...extra})}))`;

test('sneltoetsen: Delete werkt niet achter een open venster; Ctrl+Y zet ongedaan gemaakte wijziging terug', {
  skip: browserAvailable ? false : 'Stel CHROME_BIN in om deze browsertest lokaal uit te voeren',
  timeout: 90000
}, async () => {
  const browser = await launch();
  try {
    await browser.goto(page);
    await browser.eval('localStorage.clear()');
    await browser.goto(page);
    await browser.click('#demoProject');
    await sleep(500);
    await browser.click('#panel-modules [data-select-module]');
    await sleep(200);
    assert.equal(await browser.eval(`${active}.modules.length`), 3);

    // Zaaglijst open: Delete en Backspace mogen de geselecteerde module niet verwijderen.
    await browser.click('#openCutlist');
    await sleep(300);
    await browser.eval(key('Delete'));
    await browser.eval(key('Backspace'));
    await browser.eval(key('z', {ctrlKey: true}));
    await sleep(200);
    assert.equal(await browser.eval(`${active}.modules.length`), 3, 'module verdween achter het venster');
    // Escape sluit het venster.
    await browser.eval(key('Escape'));
    assert.equal(await browser.eval("document.querySelector('#modalBackdrop').classList.contains('hidden')"), true);

    // Zonder venster verwijdert Delete wel; Ctrl+Z herstelt; Ctrl+Y (Windows-redo) verwijdert opnieuw.
    await browser.click('#panel-modules [data-select-module]');
    await browser.eval(key('Delete'));
    await sleep(200);
    assert.equal(await browser.eval(`${active}.modules.length`), 2);
    await browser.eval(key('z', {ctrlKey: true}));
    await sleep(200);
    assert.equal(await browser.eval(`${active}.modules.length`), 3);
    await browser.eval(key('y', {ctrlKey: true}));
    await sleep(200);
    assert.equal(await browser.eval(`${active}.modules.length`), 2, 'Ctrl+Y deed geen redo');
    await browser.eval(key('z', {ctrlKey: true, shiftKey: true}));
    await sleep(100);
    assert.deepEqual(browser.errors(), []);
  } finally {
    await browser.close();
  }
});
