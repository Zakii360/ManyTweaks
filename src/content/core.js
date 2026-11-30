// Runs in every page. Reads the saved settings, turns them into CSS and keeps
// the page in sync when they change. The panel (panel.js) sits on top of this.
(() => {
  'use strict';
  const E = globalThis.ManyTweaks;
  const Q = globalThis.ManyTweaksQuick;
  if (!E || !Q || !/^https?:$/.test(location.protocol) || window.top !== window || globalThis.__manyTweaksLoaded) return;
  globalThis.__manyTweaksLoaded = true;

  const host = E.normalizeHost(location.hostname);
  const state = {
    settings: E.sanitizeSettings(null),
    detect: {},        // host -> 'dark' | 'light', what the page looked like before our changes
    prefs: E.effective({}, host),
    scope: 'site'      // what the panel edits: this site or all sites
  };
  const listeners = new Set();

  // ---- storage ----------------------------------------------------------

  function persist() {
    chrome.storage.local.set({ mt: state.settings }).catch(() => {});
  }

  function persistDetect() {
    chrome.storage.local.set({ mt_detect: state.detect }).catch(() => {});
  }

  function targetPrefs(scope = state.scope) {
    if (scope === 'all') return state.settings.global;
    const entry = E.siteEntry(state.settings, host);
    const key = entry.key || host;
    if (!state.settings.sites[key]) state.settings.sites[key] = {};
    return state.settings.sites[key];
  }

  function setPref(path, value, scope) {
    E.setPath(targetPrefs(scope), path, value);
    changed();
  }

  function addHidden(selector) {
    if (!E.safeSelector(selector)) return false;
    const t = targetPrefs();
    t.hidden = [...new Set([...(t.hidden || []), selector])];
    changed();
    return true;
  }

  function addKeep(selector) {
    if (!E.safeSelector(selector)) return false;
    const t = targetPrefs();
    t.dark = t.dark || {};
    t.dark.keep = [...new Set([...(t.dark.keep || []), selector])];
    changed();
    return true;
  }

  function removeKeep(selector) {
    const drop = (prefs) => { if (prefs.dark && prefs.dark.keep) prefs.dark.keep = prefs.dark.keep.filter((s) => s !== selector); };
    drop(state.settings.global);
    for (const prefs of Object.values(state.settings.sites)) drop(prefs);
    changed();
  }

  function setQuick(id, on) {
    setPref('quick.' + id, Boolean(on));
  }

  // The usual picks for this site, in one click.
  function useRecommended() {
    for (const q of Q.forHost(host)) if (q.rec) E.setPath(targetPrefs(), 'quick.' + q.id, true);
    changed();
  }

  function removeHidden(selector) {
    state.settings.global.hidden = (state.settings.global.hidden || []).filter((s) => s !== selector);
    for (const prefs of Object.values(state.settings.sites)) {
      if (prefs.hidden) prefs.hidden = prefs.hidden.filter((s) => s !== selector);
    }
    changed();
  }

  function resetSite() {
    for (const key of E.hostChain(host)) delete state.settings.sites[key];
    delete state.detect[host];
    persistDetect();
    changed();
  }

  function replaceAll(settings) {
    state.settings = E.sanitizeSettings(settings);
    changed();
  }

  function changed() {
    state.settings = E.sanitizeSettings(state.settings);
    persist();
    apply();
  }

  // ---- applying -----------------------------------------------------------

  let sheet = null;
  let styleEl = null;

  let noAdopt = false; // test hook: pretend constructed stylesheets are unavailable (as in some Firefox builds)

  // Second choice: ask the background to inject the CSS. It is not subject to the page's CSP.
  function viaBackground(css) {
    try {
      chrome.runtime.sendMessage({ type: 'mt-css', css }).then((r) => { if (!r || !r.ok) inlineStyle(css); }).catch(() => inlineStyle(css));
      return true;
    } catch { return false; }
  }

  function inlineStyle(css) {
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'mt-style';
    }
    styleEl.textContent = css;
    if (!styleEl.isConnected) (document.head || document.documentElement).appendChild(styleEl);
  }

  function writeCss(css) {
    try {
      if (noAdopt) throw new Error('adopted stylesheets off');
      if (!sheet) {
        sheet = new CSSStyleSheet();
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      }
      sheet.replaceSync(css);
      return;
    } catch { /* fall back */ }
    if (!viaBackground(css)) inlineStyle(css);
  }

  function pageIsDark() {
    const dark = state.detect[host];
    return dark === undefined ? undefined : dark === 'dark';
  }

  function apply() {
    const p = E.effective(state.settings, host);
    state.prefs = p;
    const invert = E.shouldInvert(p.theme, pageIsDark());
    state.invert = invert;
    state.quick = E.activeQuick(p, Q.CATALOG, host);
    writeCss(E.buildCss(p, { invert, quick: state.quick }));
    features(p);
    if ((p.theme === 'dark' || p.theme === 'light') && state.detect[host] === undefined && document.readyState !== 'loading') detect();
    document.documentElement.toggleAttribute('data-mt-dark', invert);
    for (const fn of listeners) fn();
  }

  // ---- features that need script, not just CSS ---------------------------

  const BLOCKED_EVENTS = ['copy', 'cut', 'paste', 'selectstart', 'dragstart'];
  const allow = (e) => e.stopImmediatePropagation();
  let unlockOn = false;

  function unlock(on) {
    if (on === unlockOn) return;
    unlockOn = on;
    for (const type of BLOCKED_EVENTS) {
      if (on) window.addEventListener(type, allow, true);
      else window.removeEventListener(type, allow, true);
    }
  }

  // Right-click: page scripts that call preventDefault on contextmenu never get to run.
  const RC_EVENTS = ['contextmenu', 'auxclick'];
  const RC_MOUSE = ['mousedown', 'mouseup', 'pointerdown', 'pointerup'];
  const rcMouse = (e) => { if (e.button === 2) e.stopImmediatePropagation(); };
  let rightOn = false;

  function rightClick(on) {
    if (on === rightOn) return;
    rightOn = on;
    for (const type of RC_EVENTS) {
      if (on) window.addEventListener(type, allow, true);
      else window.removeEventListener(type, allow, true);
    }
    for (const type of RC_MOUSE) {
      if (on) window.addEventListener(type, rcMouse, true);
      else window.removeEventListener(type, rcMouse, true);
    }
  }

  let flatTimer = 0;
  let flatObserver = null;

  function flatten() {
    flatTimer = 0;
    if (!state.prefs.page.noSticky) return;
    let seen = 0;
    const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_ELEMENT);
    for (let n = walker.nextNode(); n && seen < 6000; n = walker.nextNode(), seen++) {
      const pos = getComputedStyle(n).position;
      if (pos === 'fixed' || pos === 'sticky') n.setAttribute('data-mt-flat', '');
    }
  }

  function scheduleFlatten() {
    if (!flatTimer) flatTimer = setTimeout(flatten, 700);
  }

  function noSticky(on) {
    if (on && !flatObserver) {
      flatObserver = new MutationObserver(scheduleFlatten);
      flatObserver.observe(document.documentElement, { childList: true, subtree: true });
      scheduleFlatten();
    } else if (!on && flatObserver) {
      flatObserver.disconnect();
      flatObserver = null;
      document.querySelectorAll('[data-mt-flat]').forEach((el) => el.removeAttribute('data-mt-flat'));
    }
  }

  // A fixed element that covers most of the screen is almost always a popup, a
  // paywall or a cookie wall. Hide those and let the page scroll again.
  function dismissOverlays() {
    const vw = innerWidth;
    const vh = innerHeight;
    let hidden = 0;
    const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_ELEMENT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.localName === 'mt-panel' || n === document.body || n === document.documentElement) continue;
      const cs = getComputedStyle(n);
      if (cs.position !== 'fixed' && cs.position !== 'absolute') continue;
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = n.getBoundingClientRect();
      const covers = r.width >= vw * 0.6 && r.height >= vh * 0.45;
      const z = parseInt(cs.zIndex, 10);
      if (!covers || !(z >= 50 || cs.position === 'fixed')) continue;
      if (n.querySelector('main, article') || n.matches('main, article')) continue;
      n.style.setProperty('display', 'none', 'important');
      hidden++;
    }
    for (const el of [document.documentElement, document.body]) {
      if (!el) continue;
      const cs = getComputedStyle(el);
      if (cs.overflow === 'hidden' || cs.overflowY === 'hidden') el.style.setProperty('overflow', 'auto', 'important');
      if (cs.position === 'fixed') el.style.setProperty('position', 'static', 'important');
    }
    return hidden;
  }

  let overlayTimer = 0;
  let overlayObserver = null;

  function autoDismiss(on) {
    if (on && !overlayObserver) {
      const run = () => { overlayTimer = 0; dismissOverlays(); };
      overlayObserver = new MutationObserver(() => { if (!overlayTimer) overlayTimer = setTimeout(run, 1200); });
      overlayObserver.observe(document.documentElement, { childList: true, subtree: true });
      overlayTimer = setTimeout(run, 1500);
    } else if (!on && overlayObserver) {
      overlayObserver.disconnect();
      overlayObserver = null;
    }
  }

  // ---- QuickTweaks that need script ---------------------------------------

  let scanTimer = 0;
  let scanObserver = null;
  let scans = [];

  function runScans() {
    scanTimer = 0;
    for (const rule of scans) {
      let nodes;
      try { nodes = document.querySelectorAll(rule.selector); } catch { continue; }
      for (const el of nodes) {
        const text = (rule.attr ? el.getAttribute(rule.attr) : el.textContent || '').trim();
        if (!text || text.length > 160 || !rule.re.test(text)) continue;
        let target = el;
        try { target = (rule.closest && el.closest(rule.closest)) || el; } catch { /* bad selector */ }
        if (target !== document.body && target !== document.documentElement) target.style.setProperty('display', 'none', 'important');
      }
    }
  }

  function setScans(list) {
    scans = list.map((r) => ({ ...r, re: new RegExp(r.text, 'i') }));
    if (scans.length && !scanObserver) {
      scanObserver = new MutationObserver(() => { if (!scanTimer) scanTimer = setTimeout(runScans, 400); });
      scanObserver.observe(document.documentElement, { childList: true, subtree: true });
    } else if (!scans.length && scanObserver) {
      scanObserver.disconnect();
      scanObserver = null;
    }
    if (scans.length) runScans();
  }

  const stopAutoplay = (e) => {
    if (e.target && e.target.pause && !(navigator.userActivation && navigator.userActivation.hasBeenActive)) e.target.pause();
  };
  let autoplayOn = false;

  function noAutoplay(on) {
    if (on === autoplayOn) return;
    autoplayOn = on;
    if (on) document.addEventListener('play', stopAutoplay, true);
    else document.removeEventListener('play', stopAutoplay, true);
  }

  // Google's "Web" view (udm=14) has no AI Overviews.
  function googleWeb() {
    const u = new URL(location.href);
    if (u.pathname !== '/search' || !u.searchParams.has('q') || u.searchParams.has('udm') || u.searchParams.has('tbm')) return;
    try {
      const last = Number(sessionStorage.getItem('mt-udm') || 0);
      if (Date.now() - last < 4000) return;
      sessionStorage.setItem('mt-udm', String(Date.now()));
    } catch { /* storage blocked: still redirect once per load */ }
    u.searchParams.set('udm', '14');
    location.replace(u.href);
  }

  // After a banner is hidden, many sites leave the page unscrollable.
  let unlockUntil = 0;

  function unlockScroll() {
    unlockUntil = Date.now() + 8000;
    const fix = () => {
      for (const el of [document.documentElement, document.body]) {
        if (!el) continue;
        const cs = getComputedStyle(el);
        if (cs.overflow === 'hidden' || cs.overflowY === 'hidden') el.style.setProperty('overflow', 'auto', 'important');
      }
      if (Date.now() < unlockUntil) setTimeout(fix, 700);
    };
    fix();
  }

  const ranOnce = new Set();

  function runBehaviours(runs) {
    noAutoplay(runs.has('noAutoplay'));
    for (const name of ['googleWeb', 'unlockScroll']) {
      if (runs.has(name) && !ranOnce.has(name)) {
        ranOnce.add(name);
        (name === 'googleWeb' ? googleWeb : unlockScroll)();
      }
    }
  }

  function features(p) {
    const on = p.enabled;
    const active = on ? state.quick : [];
    const runs = new Set(active.map((q) => q.run).filter(Boolean));
    setScans(active.flatMap((q) => q.scan || []));
    runBehaviours(runs);
    unlock(on && (p.page.unlock || runs.has('allowCopy')));
    rightClick(on && (p.page.unlock || p.page.rightClick || runs.has('allowCopy') || runs.has('allowRightClick')));
    noSticky(on && p.page.noSticky);
    autoDismiss(on && p.page.dismissOverlays);
  }

  // ---- what does the page look like without us? ---------------------------

  function colorAt(x, y) {
    for (let el = document.elementFromPoint(x, y); el; el = el.parentElement) {
      const c = E.parseColor(getComputedStyle(el).backgroundColor);
      if (c && c.a > 0.5) return c;
    }
    return null;
  }

  function detect() {
    if (!document.body) return;
    const votes = [];
    const points = [[0.5, 0.5], [0.5, 0.15], [0.15, 0.5], [0.85, 0.7]];
    for (const [fx, fy] of points) {
      const c = colorAt(innerWidth * fx, innerHeight * fy);
      votes.push(c ? E.luminance(c.r, c.g, c.b) < 0.35 : false);
    }
    const dark = votes.filter(Boolean).length > votes.length / 2 ? 'dark' : 'light';
    if (state.detect[host] !== dark) {
      state.detect[host] = dark;
      persistDetect();
      apply();
    }
  }

  function startDetect() {
    if (state.prefs.theme !== 'dark' && state.prefs.theme !== 'light') return;
    detect();
    setTimeout(detect, 1800);
  }

  // ---- wiring -------------------------------------------------------------

  const RT = {
    host, state, E,
    setPref, addHidden, removeHidden, addKeep, removeKeep, setQuick, useRecommended, Q, resetSite, replaceAll, dismissOverlays,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    setScope(scope) { state.scope = scope === 'all' ? 'all' : 'site'; for (const fn of listeners) fn(); },
    scopeValues() {
      return state.scope === 'all' ? E.effective({ global: state.settings.global, sites: {} }, host) : state.prefs;
    },
    saveUi(ui) { state.settings.ui = { ...state.settings.ui, ...ui }; changed(); },
    togglePanel() { RT.panel && RT.panel.toggle(); }
  };
  E.runtime = RT;

  chrome.storage.local.get(['mt', 'mt_detect', 'mt_debug']).then((data) => {
    noAdopt = Boolean(data.mt_debug && data.mt_debug.noAdopt);
    state.settings = E.sanitizeSettings(data.mt);
    state.detect = data.mt_detect && typeof data.mt_detect === 'object' ? data.mt_detect : {};
    apply();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startDetect, { once: true });
    else startDetect();
  }).catch(() => {});

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.mt) state.settings = E.sanitizeSettings(changes.mt.newValue);
    if (changes.mt_detect) state.detect = changes.mt_detect.newValue || {};
    if (changes.mt || changes.mt_detect) apply();
  });

  chrome.runtime.onMessage.addListener((msg, sender, respond) => {
    if (sender.id !== chrome.runtime.id || !msg) return;
    if (msg.type === 'toggle-panel') { RT.togglePanel(); respond({ ok: true }); }
    else if (msg.type === 'get-info') respond({ host, enabled: state.prefs.enabled });
    else if (msg.type === 'set-enabled') { setPref('enabled', Boolean(msg.enabled)); respond({ ok: true }); }
  });

  window.addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && e.code === 'KeyM' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      RT.togglePanel();
    }
  }, true);
})();
