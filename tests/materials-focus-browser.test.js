const test = require('node:test');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const {launch, sleep} = require('../tools/browser-check.js');

const page = pathToFileURL(path.resolve(__dirname, '../index.html')).href;
const browserAvailable = process.env.CHROME_BIN || process.env.GITHUB_ACTIONS;
const active = "(()=>{const ix=JSON.parse(localStorage.getItem('douglas-designer-projects-v1'));return JSON.parse(localStorage.getItem('douglas-designer-project-v1:'+ix.activeId));})()";

async function press(browser, key, code, vk) {
  const base = {key, code, windowsVirtualKeyCode: vk};
  await browser.send('Input.dispatchKeyEvent', {type: 'rawKeyDown', ...base});
  await browser.send('Input.dispatchKeyEvent', {type: 'keyUp', ...base});
}
const typeText = (browser, text) => browser.send('Input.insertText', {text});

test('materiaallijst: Tab na een prijs gaat naar het volgende veld en behoudt de invoer', {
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
    await browser.click('.phase-tab[data-phase="build"]');
    await sleep(400);
    const prices = await browser.eval("[...document.querySelectorAll('#modalContent [data-mat^=\"price:\"]')].map(e=>e.dataset.mat)");
    assert.ok(prices.length >= 3);
    const focus = (i) => browser.eval(`(()=>{const e=document.querySelectorAll('#modalContent [data-mat^="price:"]')[${i}];e.focus();e.select();return document.activeElement===e;})()`);
    assert.equal(await focus(0), true);
    await typeText(browser, '12,5');
    await press(browser, 'Tab', 'Tab', 9);
    await sleep(300);
    assert.equal(await browser.eval(`${active}.materials.prices['${prices[0].split(':')[1]}']`), 12.5);
    assert.equal(await browser.eval("document.activeElement.dataset.mat"), prices[1], 'focus moet op het volgende prijsveld staan');
    await typeText(browser, '7');
    await press(browser, 'Tab', 'Tab', 9);
    await sleep(300);
    assert.equal(await browser.eval(`${active}.materials.prices['${prices[1].split(':')[1]}']`), 7);
    assert.equal(await browser.eval("document.activeElement.dataset.mat"), prices[2]);
    assert.deepEqual(browser.errors(), []);
  } finally {
    await browser.close();
  }
});
