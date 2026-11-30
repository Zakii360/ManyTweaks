// The on-page control panel. Lives in a shadow root so the page's CSS and our
// own tweaks (fonts, dark mode) leave it alone.
(() => {
  'use strict';
  const E = globalThis.ManyTweaks;
  if (!E || !E.runtime) return;
  const RT = E.runtime;

  const FONTS = ['Arial', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Segoe UI', 'Calibri', 'Georgia', 'Times New Roman',
    'Palatino Linotype', 'Cambria', 'Garamond', 'Comic Sans MS', 'Courier New', 'Consolas', 'OpenDyslexic',
    'system-ui', 'serif', 'sans-serif', 'monospace'];

  const CSS = `
:host{all:initial}
*{box-sizing:border-box}
.panel{position:fixed;top:12px;right:12px;z-index:2147483647;width:330px;max-height:calc(100vh - 24px);display:none;flex-direction:column;
  font:13px/1.4 system-ui,"Segoe UI",sans-serif;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.28)}
.panel.open{display:flex}
:host{--bg:#fff;--fg:#1d1f21;--muted:#6a7077;--line:#dcdfe3;--btn:#f0f1f3;--btn2:#e4e6e9;--acc:#0b7a75;--acc-fg:#fff;--bad:#b3261e}
@media (prefers-color-scheme:dark){:host{--bg:#202225;--fg:#e8e9ea;--muted:#9a9ea3;--line:#33363a;--btn:#2d2f33;--btn2:#383b40;--acc:#3fb8af;--acc-fg:#0d1f1e;--bad:#f2796f}}
header{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--line)}
header .host{flex:1;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
button{font:inherit;color:inherit;cursor:pointer}
.x{border:0;background:none;font-size:18px;line-height:1;padding:2px 6px;border-radius:4px;color:var(--muted)}
.x:hover{background:var(--btn)}
.sw{position:relative;width:34px;height:20px;border:0;border-radius:10px;background:#9aa0a6;padding:0;flex:none}
.sw i{position:absolute;top:3px;left:3px;width:14px;height:14px;border-radius:50%;background:#fff;transition:transform .12s}
.sw[aria-checked=true]{background:var(--acc)}
.sw[aria-checked=true] i{transform:translateX(14px)}
nav{display:flex;border-bottom:1px solid var(--line)}
nav button{flex:1;padding:8px 0;border:0;background:none;color:var(--muted);border-bottom:2px solid transparent}
nav button[aria-selected=true]{color:var(--fg);border-bottom-color:var(--acc);font-weight:600}
.body{overflow:auto;padding:10px 12px;flex:1}
.scope{display:flex;align-items:center;gap:8px;margin-bottom:10px;color:var(--muted)}
.seg{display:flex;background:var(--btn);border-radius:6px;padding:2px;gap:2px}
.seg button{flex:1;border:0;background:none;padding:4px 8px;border-radius:4px}
.seg button[aria-pressed=true]{background:var(--bg);box-shadow:0 0 0 1px var(--line);font-weight:600}
.row{margin:0 0 10px}
.row label{display:flex;justify-content:space-between;margin-bottom:3px}
.row .val{color:var(--muted);font-variant-numeric:tabular-nums}
.row input[type=range]{width:100%;accent-color:var(--acc)}
input[type=text],textarea,select{width:100%;font:inherit;color:inherit;background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:5px 7px}
textarea{min-height:76px;font-family:ui-monospace,Consolas,monospace;font-size:12px;resize:vertical}
.check{display:flex;gap:8px;align-items:flex-start;margin:0 0 8px;cursor:pointer}
.check input{margin-top:3px;accent-color:var(--acc)}
.check small{display:block;color:var(--muted)}
h3{font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:var(--muted);margin:14px 0 6px;font-weight:600}
h3:first-child{margin-top:0}
.btn{border:0;background:var(--btn);padding:6px 10px;border-radius:6px}
.btn:hover{background:var(--btn2)}
.btn.main{background:var(--acc);color:var(--acc-fg)}
.btns{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
ul{list-style:none;margin:0 0 10px;padding:0}
li{display:flex;align-items:center;gap:6px;padding:4px 0;border-bottom:1px solid var(--line)}
li code{flex:1;font:12px ui-monospace,Consolas,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
li .name{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
li small{color:var(--muted)}
.empty{color:var(--muted);margin:0 0 10px}
footer{display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-top:1px solid var(--line);color:var(--muted);font-size:12px}
/* credit line */
.credit{padding:0 12px 8px;color:var(--muted);font-size:11px;text-align:center}
.credit a{color:inherit}
footer button{border:0;background:none;color:var(--muted);text-decoration:underline;padding:0}
.note{color:var(--muted);font-size:12px;margin:6px 0 0}
.tab{position:fixed;top:40%;right:0;z-index:2147483646;width:7px;height:56px;border:0;border-radius:6px 0 0 6px;background:var(--acc);opacity:.35;padding:0;transition:width .12s,opacity .12s;display:none}
.tab.show{display:block}
/* When the page is flipped for dark mode, flip the panel back. The filter goes on the
   panel itself: on the host element it would become the containing block of position:fixed. */
:host([data-dark]) .panel,:host([data-dark]) .tab{filter:invert(1) hue-rotate(180deg)}
.tab:hover{width:22px;opacity:.95}
`;

  const h = (tag, props = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v !== undefined && v !== false) el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined) el.append(kid);
    return el;
  };

  const get = (obj, path) => path.split('.').reduce((o, k) => (o ? o[k] : undefined), obj);

  let host = null;
  let root = null;
  let panel = null;
  let tabBtn = null;
  let body = null;
  let current = 'quick';
  const refreshers = [];

  // ---- control builders ----------------------------------------------------
  // Each returns an element and registers a function that re-reads its value.

  function range(label, path, min, max, step, fmt, scope) {
    const val = h('span', { class: 'val' });
    const input = h('input', { type: 'range', min, max, step });
    input.addEventListener('input', () => RT.setPref(path, Number(input.value), scope));
    refreshers.push(() => {
      const v = get(RT.scopeValues(), path);
      input.value = v;
      val.textContent = fmt(v);
    });
    return h('div', { class: 'row' }, h('label', {}, label, val), input);
  }

  function check(label, hint, path) {
    const box = h('input', { type: 'checkbox' });
    box.addEventListener('change', () => RT.setPref(path, box.checked));
    refreshers.push(() => { box.checked = Boolean(get(RT.scopeValues(), path)); });
    return h('label', { class: 'check' }, box, h('span', {}, label, hint ? h('small', {}, hint) : null));
  }

  function seg(path, options) {
    const buttons = options.map(([value, text]) => {
      const b = h('button', { type: 'button' }, text);
      b.addEventListener('click', () => RT.setPref(path, value));
      return [value, b];
    });
    refreshers.push(() => {
      const v = get(RT.scopeValues(), path);
      for (const [value, b] of buttons) b.setAttribute('aria-pressed', String(value === v));
    });
    return h('div', { class: 'seg' }, buttons.map(([, b]) => b));
  }

  function scopeRow() {
    const s = h('div', { class: 'seg', style: 'flex:1' });
    const site = h('button', { type: 'button' }, 'This site');
    const all = h('button', { type: 'button' }, 'All sites');
    site.addEventListener('click', () => RT.setScope('site'));
    all.addEventListener('click', () => RT.setScope('all'));
    s.append(site, all);
    refreshers.push(() => {
      site.setAttribute('aria-pressed', String(RT.state.scope === 'site'));
      all.setAttribute('aria-pressed', String(RT.state.scope === 'all'));
    });
    return h('div', { class: 'scope' }, 'Change', s);
  }

  // ---- tabs --------------------------------------------------------------

  function quick() {
    const wrap = h('div');
    const rec = h('button', { class: 'btn main', type: 'button' }, 'Use the usual picks');
    rec.addEventListener('click', () => RT.useRecommended());
    refreshers.push(() => {
      wrap.textContent = '';
      const list = RT.Q.forHost(RT.host);
      const values = RT.scopeValues().quick;
      let group = null;
      // Site-specific groups first, "Everywhere" last.
      const order = [...new Set(list.map((q) => q.group))].sort((a, b) => (a === 'Everywhere') - (b === 'Everywhere'));
      for (const name of order) {
        wrap.append(h('h3', {}, name === 'Everywhere' ? 'On every site' : name));
        for (const q of list.filter((x) => x.group === name)) {
          const box = h('input', { type: 'checkbox' });
          box.checked = values[q.id] === true;
          box.addEventListener('change', () => RT.setQuick(q.id, box.checked));
          wrap.append(h('label', { class: 'check' }, box, h('span', {}, q.name, h('small', {}, q.hint))));
        }
      }
    });
    return [scopeRow(), h('div', { class: 'btns' }, rec), wrap,
      h('p', { class: 'note' }, 'A switch that stops working means the site changed its page. Use the Elements tab to hide it yourself.')];
  }

  function look() {
    const family = h('input', { type: 'text', list: 'mt-fonts', placeholder: 'Site default' });
    const list = h('datalist', { id: 'mt-fonts' }, FONTS.map((f) => h('option', { value: f })));
    family.addEventListener('change', () => RT.setPref('font.family', family.value.trim()));
    refreshers.push(() => { if (root.activeElement !== family) family.value = get(RT.scopeValues(), 'font.family'); });
    return [
      scopeRow(),
      h('h3', {}, 'Colour'),
      h('div', { class: 'row' }, seg('theme', [['off', 'Off'], ['dark', 'Dark'], ['light', 'Light'], ['sepia', 'Sepia']]),
        h('p', { class: 'note' }, 'Dark and Light only change the page when it needs it: Dark leaves a page that is already dark alone.')),
      range('Brightness', 'brightness', 40, 160, 5, (v) => v + '%'),
      range('Contrast', 'contrast', 40, 160, 5, (v) => v + '%'),
      check('Black and white', null, 'grayscale'),
      h('h3', {}, 'Dark and light mode, piece by piece'),
      check('Keep pictures and video natural', 'Photos, logos in images and video keep their real colours.', 'dark.images'),
      keepGroups(),
      h('h3', {}, 'Font'),
      h('div', { class: 'row' }, h('label', {}, 'Typeface'), family, list),
      range('Text size', 'font.size', 50, 250, 5, (v) => v + '%'),
      range('Line height', 'font.lineHeight', 0, 3, 0.1, (v) => (v ? v.toFixed(1) : 'site')),
      range('Letter spacing', 'font.letterSpacing', -5, 30, 1, (v) => (v ? (v / 100).toFixed(2) + ' em' : 'site')),
      h('div', { class: 'row' }, h('label', {}, 'Weight'), seg('font.weight', [['', 'Site'], ['normal', 'Normal'], ['bold', 'Bold']])),
      check('Keep code and icons as they are', 'Stops icon fonts turning into letters.', 'font.keepCode')
    ];
  }

  // Something looks wrong after Dark or Light is applied: point at it and it keeps its own colours.
  function keepGroups() {
    const listEl = h('ul');
    const none = h('p', { class: 'empty' }, 'Nothing set aside.');
    const btn = h('button', { class: 'btn', type: 'button' }, 'Keep an element\'s own colours');
    btn.addEventListener('click', () => { api.close(); RT.pick(() => { current = 'look'; api.open(); }, 'keep'); });
    refreshers.push(() => {
      const keep = RT.state.prefs.dark.keep;
      listEl.textContent = '';
      none.style.display = keep.length ? 'none' : '';
      for (const sel of keep) {
        const del = h('button', { class: 'x', type: 'button', title: 'Recolour again' }, '×');
        del.addEventListener('click', () => RT.removeKeep(sel));
        listEl.append(h('li', {}, h('code', { title: sel }, sel), del));
      }
    });
    return h('div', { class: 'row' }, h('div', { class: 'btns' }, btn), none, listEl,
      h('p', { class: 'note' }, 'Use this for a header, menu or embed that turns the wrong colour. It shows as it did before Dark or Light.'));
  }

  function elements() {
    const listEl = h('ul');
    const css = h('textarea', { placeholder: 'a { color: hotpink; }', spellcheck: 'false' });
    let timer = 0;
    css.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => RT.setPref('css', css.value), 400); });
    const count = h('p', { class: 'empty' });

    refreshers.push(() => {
      const hidden = RT.state.prefs.hidden;
      listEl.textContent = '';
      count.style.display = hidden.length ? 'none' : '';
      count.textContent = 'Nothing hidden yet.';
      for (const sel of hidden) {
        const del = h('button', { class: 'x', type: 'button', title: 'Show again' }, '×');
        del.addEventListener('click', () => RT.removeHidden(sel));
        listEl.append(h('li', {}, h('code', { title: sel }, sel), del));
      }
      if (root.activeElement !== css) css.value = get(RT.scopeValues(), 'css');
    });

    const pickBtn = h('button', { class: 'btn main', type: 'button' }, 'Pick an element to hide');
    pickBtn.addEventListener('click', () => {
      api.close();
      RT.pick(() => { current = 'elements'; api.open(); });
    });
    const dismiss = h('button', { class: 'btn', type: 'button' }, 'Dismiss popups now');
    dismiss.addEventListener('click', () => {
      const n = RT.dismissOverlays();
      dismiss.textContent = n ? `Hid ${n}` : 'Nothing found';
      setTimeout(() => { dismiss.textContent = 'Dismiss popups now'; }, 1800);
    });
    return [
      scopeRow(),
      h('div', { class: 'btns' }, pickBtn, dismiss),
      h('h3', {}, 'Hidden elements'), count, listEl,
      h('h3', {}, 'Your own CSS'), css,
      h('p', { class: 'note' }, 'Runs on pages where these settings apply. Needs a valid selector.')
    ];
  }

  function saveBtn(text, removeBg) {
    const b = h('button', { class: 'btn', type: 'button' }, text);
    b.addEventListener('click', () => { api.close(); RT.pickImage(removeBg); });
    return b;
  }

  function page() {
    return [
      scopeRow(),
      range('Page zoom', 'page.zoom', 30, 300, 5, (v) => v + '%'),
      range('Narrow the page', 'page.maxWidth', 0, 1600, 20, (v) => (v ? v + ' px' : 'off')),
      h('h3', {}, 'Cleaner'),
      check('Stop animations', null, 'page.noAnimations'),
      check('Un-stick headers and bars', 'Fixed menus scroll away with the page.', 'page.noSticky'),
      check('Hide images', null, 'page.hideImages'),
      check('Dismiss popups automatically', 'Hides big fixed overlays and unlocks scrolling.', 'page.dismissOverlays'),
      h('h3', {}, 'Readable'),
      check('Underline links', null, 'page.underlineLinks'),
      check('Highlight links', null, 'page.highlightLinks'),
      check('Allow right-click', 'Stops sites blocking the right-click menu, including on pictures.', 'page.rightClick'),
      check('Allow copy and selecting text', 'Overrides pages that block them (also allows right-click).', 'page.unlock'),
      h('h3', {}, 'Pictures'),
      h('p', { class: 'note' }, 'Save any picture as a PNG, even when the page blocks the right-click menu or covers the picture with an invisible layer.'),
      h('div', { class: 'btns' }, saveBtn('Save a picture as PNG', false), saveBtn('Save without flat background', true)),
      h('p', { class: 'note' }, 'You can also right-click a picture and choose "Save as clean PNG".')
    ];
  }

  function sites() {
    const listEl = h('ul');
    const edge = h('input', { type: 'checkbox' });
    edge.addEventListener('change', () => RT.saveUi({ edgeTab: edge.checked }));
    const file = h('input', { type: 'file', accept: 'application/json,.json', style: 'display:none' });
    const status = h('p', { class: 'note' });

    refreshers.push(() => {
      const all = RT.state.settings.sites;
      listEl.textContent = '';
      const keys = Object.keys(all).filter((k) => Object.keys(all[k]).length).sort();
      if (!keys.length) listEl.append(h('li', {}, h('span', { class: 'name' }, 'No saved sites yet.')));
      for (const key of keys) {
        const del = h('button', { class: 'x', type: 'button', title: 'Forget this site' }, '×');
        del.addEventListener('click', () => { delete RT.state.settings.sites[key]; RT.replaceAll(RT.state.settings); });
        listEl.append(h('li', {}, h('span', { class: 'name' }, key), h('small', {}, summary(all[key])), del));
      }
      edge.checked = RT.state.settings.ui.edgeTab !== false;
    });

    const exportBtn = h('button', { class: 'btn', type: 'button' }, 'Export');
    exportBtn.addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(RT.state.settings, null, 2)], { type: 'application/json' }));
      const a = h('a', { href: url, download: 'manytweaks-settings.json' });
      root.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    const importBtn = h('button', { class: 'btn', type: 'button' }, 'Import');
    importBtn.addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
      try {
        RT.replaceAll(JSON.parse(await file.files[0].text()));
        status.textContent = 'Imported.';
      } catch {
        status.textContent = 'That file is not a ManyTweaks export.';
      }
      file.value = '';
    });
    const wipe = h('button', { class: 'btn', type: 'button' }, 'Reset everything');
    wipe.addEventListener('click', () => {
      if (wipe.dataset.sure) { RT.replaceAll(null); delete wipe.dataset.sure; wipe.textContent = 'Reset everything'; }
      else { wipe.dataset.sure = '1'; wipe.textContent = 'Click again to confirm'; setTimeout(() => { delete wipe.dataset.sure; wipe.textContent = 'Reset everything'; }, 3000); }
    });

    return [
      h('h3', {}, 'Saved sites'), listEl,
      h('div', { class: 'btns' }, exportBtn, importBtn, wipe, file), status,
      h('h3', {}, 'Panel'),
      h('label', { class: 'check' }, edge, h('span', {}, 'Show the edge tab', h('small', {}, 'Open the panel any time with Alt+Shift+M.')))
    ];
  }

  function summary(prefs) {
    const bits = [];
    if (prefs.theme && prefs.theme !== 'off') bits.push(prefs.theme);
    if (prefs.font && Object.keys(prefs.font).length) bits.push('font');
    if (prefs.hidden && prefs.hidden.length) bits.push(prefs.hidden.length + ' hidden');
    if (prefs.page && Object.keys(prefs.page).length) bits.push('page');
    if (prefs.quick && Object.keys(prefs.quick).length) bits.push('quick');
    if (prefs.css) bits.push('css');
    if (prefs.enabled === false) bits.push('off');
    return bits.join(', ');
  }

  const TABS = [['quick', 'Quick', quick], ['look', 'Look', look], ['elements', 'Elements', elements], ['page', 'Page', page], ['sites', 'Sites', sites]];

  // ---- shell ---------------------------------------------------------------

  function renderBody() {
    refreshers.length = 0;
    body.textContent = '';
    const make = TABS.find((t) => t[0] === current)[2];
    body.append(...make());
    refresh();
  }

  function refresh() {
    if (!panel) return;
    for (const fn of refreshers) fn();
    panel.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === current)));
    const on = RT.state.prefs.enabled;
    siteSwitch.setAttribute('aria-checked', String(on));
    tabBtn.classList.toggle('show', RT.state.settings.ui.edgeTab !== false && !panel.classList.contains('open'));
  }

  let siteSwitch = null;

  function build() {
    host = document.createElement('mt-panel');
    host.setAttribute('data-mt-ui', '');
    root = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = CSS;

    siteSwitch = h('button', { class: 'sw', type: 'button', role: 'switch', 'aria-label': 'Tweaks on for this site', title: 'Tweaks on for this site' }, h('i'));
    siteSwitch.addEventListener('click', () => RT.setPref('enabled', !RT.state.prefs.enabled, 'site'));
    const close = h('button', { class: 'x', type: 'button', 'aria-label': 'Close' }, '×');
    close.addEventListener('click', () => api.close());

    const nav = h('nav', { role: 'tablist' }, TABS.map(([id, name]) => {
      const b = h('button', { type: 'button', role: 'tab', 'data-tab': id }, name);
      b.addEventListener('click', () => { current = id; renderBody(); });
      return b;
    }));
    body = h('div', { class: 'body' });
    const reset = h('button', { type: 'button' }, 'Reset this site');
    reset.addEventListener('click', () => RT.resetSite());

    panel = h('div', { class: 'panel', role: 'dialog', 'aria-label': 'ManyTweaks' },
      h('header', {}, h('span', { class: 'host' }, RT.host || 'This page'), siteSwitch, close),
      nav, body,
      h('footer', {}, h('span', {}, 'Saved automatically'), reset),
      h('div', { class: 'credit' }, 'Made with 💖 by ', h('a', { href: 'https://github.com/Zakii360', target: '_blank', rel: 'noopener' }, 'Zaki'), ' (Zakii360 on GitHub)'));
    tabBtn = h('button', { class: 'tab', type: 'button', 'aria-label': 'Open ManyTweaks', title: 'ManyTweaks (Alt+Shift+M)' });
    tabBtn.addEventListener('click', () => api.open());

    root.append(style, panel, tabBtn);
    panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.close(); e.stopPropagation(); });
    document.documentElement.append(host);
    renderBody();
    RT.subscribe(() => { applyCounterZoom(); refresh(); });
    applyCounterZoom();
  }

  // The page zoom would shrink or grow the panel too; undo it.
  function applyCounterZoom() {
    host.toggleAttribute('data-dark', Boolean(RT.state.invert));
    const z = RT.state.prefs.enabled ? RT.state.prefs.page.zoom : 100;
    host.style.cssText = z === 100 ? '' : `zoom:${(100 / z).toFixed(4)}`;
  }

  const api = {
    open() { if (!host) build(); panel.classList.add('open'); renderBody(); },
    close() { if (panel) { panel.classList.remove('open'); refresh(); } },
    toggle() { if (panel && panel.classList.contains('open')) api.close(); else api.open(); }
  };
  RT.panel = api;

  // Show the edge tab as soon as the page has a body.
  const init = () => { if (RT.state.settings.ui.edgeTab !== false && !host) build(), refresh(); };
  const ready = () => setTimeout(init, 0);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, { once: true });
  else ready();
  // Settings arrive asynchronously; build the tab once they say it should be there.
  RT.subscribe(() => { if (!host && RT.state.settings.ui.edgeTab !== false && document.body) init(); });
})();
