'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../src/shared/engine.js');
const Q = require('../src/shared/quicktweaks.js');

test('host chain walks up to the registrable-looking domain', () => {
  assert.deepEqual(E.hostChain('www.docs.example.com'), ['docs.example.com', 'example.com']);
  assert.deepEqual(E.hostChain('localhost'), ['localhost']);
});

test('site settings beat global ones, parents apply to subdomains', () => {
  const s = { global: { font: { size: 110 }, theme: 'sepia' }, sites: { 'example.com': { theme: 'dark', font: { family: 'Georgia' } } } };
  const p = E.effective(s, 'docs.example.com');
  assert.equal(p.theme, 'dark');
  assert.equal(p.font.size, 110);
  assert.equal(p.font.family, 'Georgia');
  assert.equal(E.effective(s, 'other.org').theme, 'sepia');
});

test('hidden elements and kept groups are combined from both levels', () => {
  const s = { global: { hidden: ['.a'], dark: { keep: ['.k1'] } }, sites: { 'x.com': { hidden: ['.b'], dark: { keep: ['.k2'] } } } };
  const p = E.effective(s, 'x.com');
  assert.deepEqual(p.hidden, ['.a', '.b']);
  assert.deepEqual(p.dark.keep, ['.k1', '.k2']);
});

test('bad values are clamped or dropped', () => {
  const p = E.sanitizePrefs({ theme: 'neon', brightness: 9999, font: { family: 'a;}{b', size: -3 }, hidden: ['{x}', '.ok'], page: { zoom: 'abc' } });
  assert.equal(p.theme, 'off');
  assert.equal(p.brightness, 160);
  assert.equal(p.font.family, '');
  assert.equal(p.font.size, 50);
  assert.deepEqual(p.hidden, ['.ok']);
  assert.equal(p.page.zoom, 100);
});

test('dark flips only pages that are light; light only pages that are dark', () => {
  assert.equal(E.shouldInvert('dark', false), true);
  assert.equal(E.shouldInvert('dark', true), false);
  assert.equal(E.shouldInvert('dark', undefined), true);
  assert.equal(E.shouldInvert('light', true), true);
  assert.equal(E.shouldInvert('light', false), false);
  assert.equal(E.shouldInvert('light', undefined), false);
});

test('CSS: nothing set means nothing emitted', () => {
  assert.equal(E.buildCss(E.DEFAULTS), '');
  assert.equal(E.buildCss({ ...E.DEFAULTS, enabled: false, theme: 'dark', hidden: ['.x'] }, { invert: true }), '');
});

test('CSS: dark mode keeps images, honours kept groups, can drop the image rule', () => {
  const base = E.sanitizePrefs({ theme: 'dark', dark: { keep: ['.logo'] } });
  const css = E.buildCss(base, { invert: true });
  assert.match(css, /html\{filter:invert\(1\) hue-rotate\(180deg\)!important\}/);
  assert.match(css, /img,picture,video/);
  assert.match(css, /\.logo\{filter:invert\(1\)/);
  const noImg = E.buildCss(E.sanitizePrefs({ theme: 'dark', dark: { images: false } }), { invert: true });
  assert.doesNotMatch(noImg, /img,picture,video/);
});

test('CSS: font rules skip icon fonts and code unless told not to', () => {
  const css = E.buildCss(E.sanitizePrefs({ font: { family: 'Georgia', size: 120, lineHeight: 1.6 } }));
  assert.match(css, /font-family:"Georgia"/);
  assert.match(css, /:not\(i,code,pre/);
  assert.match(css, /font-size:120%/);
  assert.match(css, /line-height:1.6/);
  assert.doesNotMatch(E.buildCss(E.sanitizePrefs({ font: { family: 'Georgia', keepCode: false } })), /:not\(i,code/);
});

test('CSS: a font name cannot break out of its rule', () => {
  const css = E.buildCss(E.sanitizePrefs({ font: { family: 'Arial"}body{display:none' } }));
  assert.doesNotMatch(css, /display:none/);
});

test('QuickTweaks: only the ones switched on, only on their sites', () => {
  const p = E.sanitizePrefs({ quick: { 'yt-ask': true, cookies: true, 'yt-shorts': false } });
  const onYt = E.activeQuick(p, Q.CATALOG, 'www.youtube.com').map((q) => q.id);
  assert.deepEqual(onYt.sort(), ['cookies', 'yt-ask']);
  assert.deepEqual(E.activeQuick(p, Q.CATALOG, 'example.com').map((q) => q.id), ['cookies']);
  const css = E.buildCss(p, { quick: E.activeQuick(p, Q.CATALOG, 'www.youtube.com') });
  assert.match(css, /yt-button-view-model:has\(button\[aria-label\^="Ask" i\]\)\{display:none!important\}/);
});

test('catalog: unique ids, safe selectors, valid scan patterns', () => {
  const ids = new Set();
  for (const q of Q.CATALOG) {
    assert.ok(/^[a-z0-9-]{1,40}$/.test(q.id), q.id);
    assert.ok(!ids.has(q.id), 'duplicate ' + q.id);
    ids.add(q.id);
    assert.ok(q.name && q.hint && q.group, q.id);
    for (const s of q.css) assert.ok(E.safeSelector(s), `${q.id}: ${s}`);
    for (const r of q.scan || []) {
      assert.doesNotThrow(() => new RegExp(r.text, 'i'), q.id);
      assert.ok(E.safeSelector(r.selector), q.id);
    }
  }
});

test('imported settings are cleaned', () => {
  const s = E.sanitizeSettings({
    global: { theme: 'dark', evil: 1, font: { size: 9999, junk: 1 }, quick: { cookies: true, 'bad id': true } },
    sites: { 'A.com': { hidden: ['.x', '{bad}'], css: 'a{}' }, 'bad host!': { theme: 'dark' } },
    ui: { edgeTab: false }
  });
  assert.deepEqual(s.global, { theme: 'dark', font: { size: 250 }, quick: { cookies: true } });
  assert.deepEqual(Object.keys(s.sites), ['a.com']);
  assert.deepEqual(s.sites['a.com'].hidden, ['.x']);
  assert.equal(s.ui.edgeTab, false);
  assert.deepEqual(E.sanitizeSettings('nope').sites, {});
});

test('setPath builds nested partial objects', () => {
  assert.deepEqual(E.setPath({}, 'font.size', 120), { font: { size: 120 } });
  assert.deepEqual(E.setPath({ quick: { a: true } }, 'quick.b', true), { quick: { a: true, b: true } });
});
