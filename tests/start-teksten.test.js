const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../ux.css'), 'utf8');

test('startkeuzes leggen uit wat ze doen en houden hun id', () => {
  for (const id of ['newProject', 'newFreeProject']) {
    const m = html.match(new RegExp('<button[^>]*id="' + id + '"[^>]*>([\\s\\S]*?)</button>'));
    assert.ok(m, id + ' ontbreekt');
    assert.match(m[1], /<strong>[^<]+<\/strong><small>[^<]{15,}<\/small>/, id + ' mist een korte uitleg');
  }
});

test('programmatische kopfocus toont geen kader', () => {
  assert.match(css, /h1\[tabindex="-1"\]:focus[^{]*\{\s*outline:\s*none/);
});
