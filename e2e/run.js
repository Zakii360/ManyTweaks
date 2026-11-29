// Loads the extension in Chromium and checks it against the pages in server.js.
// Needs Playwright: `npm i -D playwright` then `npm run e2e`.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const os = require('os');
const https = require('https');
const { execFileSync } = require('child_process');
const server = require('./server');

const ext = path.resolve(__dirname, '../src');
let passed = 0;
let failed = 0;
const ok = (name, cond, extra = '') => {
  cond ? passed++ : failed++;
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${extra && !cond ? '  ' + extra : ''}`);
};

(async () => {
  await new Promise((r) => server.listen(8099, r));
  // youtube.com, linkedin.com and google.com are on Chromium's HSTS preload list, so plain http to them is
  // refused. Those pages are served over HTTPS (self-signed, errors ignored) on 8443 instead.
  const certDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mt-cert-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost',
    '-keyout', path.join(certDir, 'k.pem'), '-out', path.join(certDir, 'c.pem')], { stdio: 'ignore' });
  const secure = https.createServer({ key: fs.readFileSync(path.join(certDir, 'k.pem')), cert: fs.readFileSync(path.join(certDir, 'c.pem')) },
    server.listeners('request')[0]);
  await new Promise((r) => secure.listen(8443, r));
  const ctx = await chromium.launchPersistentContext('/tmp/mt-e2e-' + Date.now(), {
    headless: false,
    args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`, '--no-sandbox', '--ignore-certificate-errors', '--no-proxy-server',
      '--autoplay-policy=no-user-gesture-required',
      '--host-resolver-rules=MAP *.test 127.0.0.1, MAP www.youtube.com 127.0.0.1, MAP www.linkedin.com 127.0.0.1, MAP www.google.com 127.0.0.1, MAP csp.test 127.0.0.1']
  });
  const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
  const extId = new URL(sw.url()).host;
  const set = (mt) => sw.evaluate((mt) => chrome.storage.local.set({ mt }), mt);
  const clear = () => sw.evaluate(() => chrome.storage.local.clear());
  const cs = (page, sel, prop) => page.$eval(sel, (el, p) => getComputedStyle(el)[p], prop);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const go = async (url) => { await page.goto(url); await page.waitForTimeout(500); };

  // Chromium sometimes skips content scripts on the very first navigation after startup; warm up.
  await go('http://plain.test:8099/light');

  // ---- font ------------------------------------------------------------------
  await set({ version: 1, global: {}, sites: { 'plain.test': { font: { family: 'Georgia', size: 120, lineHeight: 1.8 } } }, ui: { edgeTab: false } });
  await go('http://plain.test:8099/light');
  ok('font family applied to text', (await cs(page, '#p', 'fontFamily')).includes('Georgia'));
  ok('code keeps its monospace font', (await cs(page, '#code', 'fontFamily')).includes('monospace'));
  ok('icon font left alone', (await cs(page, '#icon', 'fontFamily')).includes('FakeIcons'));
  ok('text size scaled', parseFloat(await cs(page, 'html', 'fontSize')) > 18);
  ok('line height applied', (await cs(page, '#p', 'lineHeight')) !== 'normal');

  // ---- dark mode ----------------------------------------------------------------
  await set({ version: 1, global: {}, sites: { 'plain.test': { theme: 'dark', dark: { keep: ['#logo'] } }, 'dark.test': { theme: 'dark' }, 'dl.test': { theme: 'light' } }, ui: { edgeTab: false } });
  await go('http://plain.test:8099/light');
  ok('dark on a light page flips it', (await cs(page, 'html', 'filter')).includes('invert'));
  ok('pictures keep their colours (re-flipped)', (await cs(page, '#img', 'filter')).includes('invert'));
  ok('kept group is re-flipped', (await cs(page, '#logo', 'filter')).includes('invert'));
  await page.evaluate(() => window.scrollTo(0, 800)); await page.waitForTimeout(150);
  const top = await page.$eval('#fix', (e) => Math.round(e.getBoundingClientRect().top));
  ok('fixed header still sticks to the viewport under the filter', top === 0, 'top=' + top);
  await go('http://dark.test:8099/dark');
  ok('dark on an already dark page does nothing', (await cs(page, 'html', 'filter')) === 'none');
  await go('http://dl.test:8099/dark');
  ok('light on a dark page flips it', (await cs(page, 'html', 'filter')).includes('invert'));
  await go('http://dl.test:8099/light');
  ok('light on a light page does nothing', (await cs(page, 'html', 'filter')) === 'none');

  // ---- CSP -----------------------------------------------------------------------
  await set({ version: 1, global: {}, sites: { 'csp.test': { hidden: ['#ad'] } }, ui: { edgeTab: false } });
  await go('http://csp.test:8099/light');
  ok('works on a page whose CSP forbids styles', (await cs(page, '#ad', 'display')) === 'none');

  // ---- QuickTweaks -----------------------------------------------------------------
  await set({ version: 1, global: {}, sites: { 'www.youtube.com': { quick: { 'yt-ask': true, 'yt-shorts': true } } }, ui: { edgeTab: false } });
  await go('https://www.youtube.com:8443/yt');
  ok('Ask button hidden (by label)', (await cs(page, '#askbtn', 'display')) === 'none' || (await cs(page, '#chip', 'display')) === 'none');
  ok('Shorts shelf hidden', (await cs(page, '#shorts', 'display')) === 'none');
  ok('comments stay when their tweak is off', (await cs(page, '#comments', 'display')) !== 'none');
  await set({ version: 1, global: {}, sites: { 'www.youtube.com': { quick: { 'yt-comments': true } } }, ui: { edgeTab: false } });
  await go('https://www.youtube.com:8443/yt');
  ok('comments tweak hides comments', (await cs(page, '#comments', 'display')) === 'none');
  ok('other YouTube tweaks stay off', (await cs(page, '#shorts', 'display')) !== 'none');

  await set({ version: 1, global: {}, sites: { 'www.linkedin.com': { quick: { 'li-promoted': true } } }, ui: { edgeTab: false } });
  await go('https://www.linkedin.com:8443/li');
  ok('Promoted post hidden by its label', (await cs(page, '#post1', 'display')) === 'none');
  ok('normal post stays', (await cs(page, '#post2', 'display')) !== 'none');

  await set({ version: 1, global: { quick: { cookies: true } }, sites: {}, ui: { edgeTab: false } });
  await go('http://plain.test:8099/cookie');
  ok('cookie banner hidden everywhere', (await cs(page, '#onetrust-banner-sdk', 'display')) === 'none');
  await page.waitForTimeout(900);
  ok('page scroll unlocked after the banner', (await cs(page, 'body', 'overflow')) !== 'hidden');

  await set({ version: 1, global: {}, sites: {}, ui: { edgeTab: false } });
  await go('http://plain.test:8099/auto');
  const playingBefore = await page.$eval('#a', (a) => !a.paused);
  await set({ version: 1, global: { quick: { 'no-autoplay': true } }, sites: {}, ui: { edgeTab: false } });
  await go('http://plain.test:8099/auto');
  const pausedAfter = await page.$eval('#a', (a) => a.paused);
  ok('autoplay stopped by QuickTweak (control page did autoplay)', pausedAfter && playingBefore, `before=${playingBefore} after-paused=${pausedAfter}`);
  await page.click('#go'); await page.waitForTimeout(300);
  ok('a click still plays it', await page.$eval('#a', (a) => !a.paused));

  await set({ version: 1, global: { quick: { 'google-web': true } }, sites: {}, ui: { edgeTab: false } });
  await page.goto('https://www.google.com:8443/search?q=cats'); await page.waitForTimeout(800);
  ok('Google search gets the Web view (udm=14)', page.url().includes('udm=14') && page.url().includes('q=cats'), page.url());

  await set({ version: 1, global: { quick: { 'unlock-text': true } }, sites: {}, ui: { edgeTab: false } });
  await go('http://plain.test:8099/copy');
  ok('copy-blocked text becomes selectable', (await cs(page, '#p', 'userSelect')) === 'text');

  // ---- the panel -------------------------------------------------------------------
  await clear();
  await go('http://plain.test:8099/light');
  await page.keyboard.press('Alt+Shift+KeyM'); await page.waitForTimeout(300);
  const panelOpen = await page.evaluate(() => !!document.querySelector('mt-panel')?.shadowRoot.querySelector('.panel.open'));
  ok('Alt+Shift+M opens the panel', panelOpen);
  const inPanel = (fn, arg) => page.evaluate(fn, arg);
  await inPanel(() => document.querySelector('mt-panel').shadowRoot.querySelector('nav [data-tab=look]').click());
  await inPanel(() => {
    const seg = [...document.querySelector('mt-panel').shadowRoot.querySelectorAll('.seg button')].find((b) => b.textContent === 'Dark');
    seg.click();
  });
  await page.waitForTimeout(500);
  ok('panel: Dark button turns on dark mode and detects the page', (await cs(page, 'html', 'filter')).includes('invert'));
  const stored = await sw.evaluate(async () => (await chrome.storage.local.get('mt')).mt);
  const rect = await page.evaluate(() => { const r = document.querySelector('mt-panel').shadowRoot.querySelector('.panel').getBoundingClientRect(); return [r.right, r.top, innerWidth]; });
  ok('panel stays on screen while dark mode is on', rect[0] <= rect[2] && rect[1] >= 0 && rect[0] > 300, JSON.stringify(rect));
  ok('choice saved under this site', stored.sites['plain.test'] && stored.sites['plain.test'].theme === 'dark', JSON.stringify(stored));
  await page.reload(); await page.waitForTimeout(500);
  ok('choice survives a reload', (await cs(page, 'html', 'filter')).includes('invert'));
  await go('http://other.test:8099/light');
  ok('other sites untouched', (await cs(page, 'html', 'filter')) === 'none');

  // pick an element to hide, through the panel
  await go('http://plain.test:8099/light');
  await sw.evaluate(() => chrome.storage.local.clear());
  await page.reload(); await page.waitForTimeout(400);
  await page.keyboard.press('Alt+Shift+KeyM'); await page.waitForTimeout(200);
  await inPanel(() => document.querySelector('mt-panel').shadowRoot.querySelector('nav [data-tab=elements]').click());
  await inPanel(() => document.querySelector('mt-panel').shadowRoot.querySelector('.btn.main').click());
  await page.waitForTimeout(200);
  const box = await page.$eval('#ad', (e) => { const r = e.getBoundingClientRect(); return [r.x + 5, r.y + 5]; });
  await page.mouse.move(box[0], box[1]); await page.mouse.click(box[0], box[1]);
  await page.waitForTimeout(400);
  ok('picker hides the clicked element', (await cs(page, '#ad', 'display')) === 'none');
  await page.reload(); await page.waitForTimeout(500);
  ok('hidden element stays hidden after reload', (await cs(page, '#ad', 'display')) === 'none');

  // screenshot for a human look
  await page.keyboard.press('Alt+Shift+KeyM'); await page.waitForTimeout(300);
  await page.screenshot({ path: path.resolve(__dirname, 'panel.png') });

  // popup page loads
  const popup = await ctx.newPage();
  await popup.goto(`chrome-extension://${extId}/popup/popup.html`);
  ok('popup loads', (await popup.title()) === 'ManyTweaks');

  ok('no page errors', errs.length === 0, errs.join(' | '));
  console.log(`\n${passed} passed, ${failed} failed`);
  await ctx.close();
  server.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('HARNESS ERROR', e); process.exit(2); });
