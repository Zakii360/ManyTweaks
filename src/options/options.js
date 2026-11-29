'use strict';

const E = globalThis.ManyTweaks;
const $ = (id) => document.getElementById(id);
let settings = E.sanitizeSettings(null);

function summary(prefs) {
  const bits = [];
  if (prefs.theme && prefs.theme !== 'off') bits.push(prefs.theme + ' mode');
  if (prefs.font && Object.keys(prefs.font).length) bits.push('font');
  if (prefs.hidden && prefs.hidden.length) bits.push(`${prefs.hidden.length} hidden`);
  if (prefs.page && Object.keys(prefs.page).length) bits.push('page tweaks');
  if (prefs.quick && Object.keys(prefs.quick).length) bits.push('QuickTweaks');
  if (prefs.css) bits.push('custom CSS');
  if (prefs.enabled === false) bits.push('turned off');
  return bits.join(', ');
}

function draw() {
  const body = $('sites').tBodies[0];
  body.textContent = '';
  const keys = Object.keys(settings.sites).filter((k) => Object.keys(settings.sites[k]).length).sort();
  $('none').hidden = keys.length > 0;
  for (const key of keys) {
    const del = document.createElement('button');
    del.textContent = 'Forget';
    del.onclick = () => { delete settings.sites[key]; save(); };
    const row = body.insertRow();
    row.insertCell().textContent = key;
    const what = row.insertCell();
    what.className = 'what';
    what.textContent = summary(settings.sites[key]);
    const act = row.insertCell();
    act.className = 'act';
    act.append(del);
  }
}

async function save() {
  settings = E.sanitizeSettings(settings);
  await chrome.storage.local.set({ mt: settings });
  draw();
}

$('export').onclick = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'manytweaks-settings.json' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('import').onclick = () => $('file').click();
$('file').onchange = async () => {
  try {
    settings = E.sanitizeSettings(JSON.parse(await $('file').files[0].text()));
    await save();
    $('status').textContent = 'Imported.';
  } catch {
    $('status').textContent = 'That file is not a ManyTweaks export.';
  }
  $('file').value = '';
};
$('wipe').onclick = async () => {
  if ($('wipe').dataset.sure) {
    settings = E.sanitizeSettings(null);
    await chrome.storage.local.remove('mt_detect');
    await save();
    delete $('wipe').dataset.sure;
    $('wipe').textContent = 'Reset everything';
  } else {
    $('wipe').dataset.sure = '1';
    $('wipe').textContent = 'Click again to confirm';
  }
};

chrome.storage.local.get('mt').then((d) => { settings = E.sanitizeSettings(d.mt); draw(); });
chrome.storage.onChanged.addListener((c) => { if (c.mt) { settings = E.sanitizeSettings(c.mt.newValue); draw(); } });
