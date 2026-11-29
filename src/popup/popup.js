'use strict';

const $ = (id) => document.getElementById(id);
let tabId = null;

async function ask(message) {
  return chrome.tabs.sendMessage(tabId, message);
}

async function load() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  tabId = tab?.id ?? null;
  try {
    const info = await ask({ type: 'get-info' });
    $('host').textContent = info.host;
    $('power').setAttribute('aria-checked', String(info.enabled));
  } catch {
    $('host').textContent = 'This page can’t be changed';
    $('power').disabled = true;
    $('open').disabled = true;
  }
}

$('power').onclick = async () => {
  const on = $('power').getAttribute('aria-checked') !== 'true';
  try { await ask({ type: 'set-enabled', enabled: on }); $('power').setAttribute('aria-checked', String(on)); }
  catch { /* page went away */ }
};
$('open').onclick = async () => {
  try { await ask({ type: 'toggle-panel' }); window.close(); }
  catch { $('error').textContent = 'Reload the page and try again.'; $('error').hidden = false; }
};
$('manage').onclick = () => { chrome.runtime.openOptionsPage(); window.close(); };

load();
