'use strict';

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-panel') return;
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (tab?.id !== undefined) chrome.tabs.sendMessage(tab.id, { type: 'toggle-panel' }).catch(() => {});
});

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason !== 'install') return;
  const { mt } = await chrome.storage.local.get('mt');
  if (!mt) await chrome.storage.local.set({ mt: { version: 1, global: {}, sites: {}, ui: { edgeTab: true } } });
});

// ---- pictures ---------------------------------------------------------------

const MENU_PLAIN = 'mt-save-png';
const MENU_NOBG = 'mt-save-png-nobg';

function makeMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU_PLAIN, title: 'Save as clean PNG', contexts: ['image'] });
    chrome.contextMenus.create({ id: MENU_NOBG, title: 'Save as PNG without flat background', contexts: ['image'] });
  });
}
chrome.runtime.onInstalled.addListener(makeMenus);
chrome.runtime.onStartup.addListener(makeMenus);

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab || tab.id === undefined || !info.srcUrl) return;
  chrome.tabs.sendMessage(tab.id, { type: 'save-image', src: info.srcUrl, removeBg: info.menuItemId === MENU_NOBG },
    info.frameId !== undefined ? { frameId: info.frameId } : undefined).catch(() => {});
});

// The page cannot always read a picture from another site, but the extension can.
const MAX_BYTES = 40 * 1024 * 1024;

chrome.runtime.onMessage.addListener((msg, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !msg || msg.type !== 'mt-fetch') return;
  (async () => {
    try {
      if (!/^https?:/i.test(msg.url)) throw new Error('not a web address');
      const res = await fetch(msg.url, { credentials: 'include' });
      if (!res.ok) throw new Error('the site answered ' + res.status);
      const buf = new Uint8Array(await res.arrayBuffer());
      if (buf.length > MAX_BYTES) throw new Error('the picture is too large');
      let bin = '';
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      respond({ ok: true, mime: res.headers.get('content-type') || 'image/png', data: btoa(bin) });
    } catch (err) {
      respond({ ok: false, error: String(err && err.message || err) });
    }
  })();
  return true;
});

// ---- styles for browsers that will not take a constructed stylesheet ------------

const injected = new Map(); // "tab:frame" -> the CSS last injected, so it can be swapped out
const queue = new Map(); // "tab:frame" -> pending work, so swaps happen one at a time and in order

chrome.runtime.onMessage.addListener((msg, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !msg || msg.type !== 'mt-css' || !sender.tab) return;
  const key = sender.tab.id + ':' + (sender.frameId || 0);
  const target = { tabId: sender.tab.id, frameIds: [sender.frameId || 0] };
  const run = async () => {
    try {
      const old = injected.get(key);
      if (old !== undefined) await chrome.scripting.removeCSS({ target, css: old, origin: 'USER' }).catch(() => {});
      if (msg.css) await chrome.scripting.insertCSS({ target, css: String(msg.css), origin: 'USER' });
      injected.set(key, msg.css || '');
      respond({ ok: true });
    } catch (err) {
      respond({ ok: false, error: String(err && err.message || err) });
    }
  };
  queue.set(key, (queue.get(key) || Promise.resolve()).then(run));
  return true;
});
chrome.tabs.onRemoved.addListener((id) => { for (const k of [...injected.keys()]) if (k.startsWith(id + ':')) { injected.delete(k); queue.delete(k); } });
