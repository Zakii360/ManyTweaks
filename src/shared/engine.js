// Settings model and CSS generation. No browser APIs in here, so it runs in
// the content script, the options page and the unit tests alike.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ManyTweaks = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEFAULTS = {
    enabled: true,
    theme: 'off',            // off | dark | light | sepia
    brightness: 100,         // percent
    contrast: 100,
    grayscale: false,
    font: {
      family: '',            // empty = leave the site's font alone
      size: 100,             // percent of the page's base size
      lineHeight: 0,         // 0 = leave alone, otherwise 1.0 - 3.0
      letterSpacing: 0,      // in hundredths of an em
      weight: '',            // '' | normal | bold
      keepCode: true         // leave code and icon fonts alone
    },
    page: {
      zoom: 100,
      maxWidth: 0,           // px, 0 = off
      noAnimations: false,
      noSticky: false,
      hideImages: false,
      underlineLinks: false,
      highlightLinks: false,
      unlock: false,         // allow copy, selection and right-click
      rightClick: false,     // allow right-click (and the image menu) only
      dismissOverlays: false
    },
    dark: {
      images: true,          // pictures and video keep their real colours
      keep: []               // element groups that keep their own colours
    },
    quick: {},               // QuickTweaks switched on, by id
    css: '',
    hidden: []
  };

  const THEMES = ['off', 'dark', 'light', 'sepia'];

  const clamp = (n, lo, hi, fallback) => {
    n = Number(n);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
  };

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  // Later objects win key by key; arrays are replaced, not merged.
  function merge(base, ...layers) {
    const out = Array.isArray(base) ? base.slice() : { ...base };
    for (const layer of layers) {
      if (!isPlainObject(layer)) continue;
      for (const key of Object.keys(layer)) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
        const value = layer[key];
        out[key] = isPlainObject(value) && isPlainObject(out[key]) ? merge(out[key], value) : value;
      }
    }
    return out;
  }

  function normalizeHost(host) {
    return String(host || '').toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
  }

  // "a.b.example.com" -> a.b.example.com, b.example.com, example.com
  function hostChain(host) {
    const parts = normalizeHost(host).split('.').filter(Boolean);
    const chain = [];
    for (let i = 0; i < parts.length - 1 || (parts.length === 1 && i === 0); i++) {
      chain.push(parts.slice(i).join('.'));
    }
    return chain;
  }

  // The most specific saved entry for this host wins, then its parents.
  function siteEntry(settings, host) {
    for (const key of hostChain(host)) {
      if (settings.sites && Object.prototype.hasOwnProperty.call(settings.sites, key)) return { key, prefs: settings.sites[key] };
    }
    return { key: null, prefs: {} };
  }

  function effective(settings, host) {
    const entry = siteEntry(settings, host);
    const global = settings.global || {};
    const merged = merge(DEFAULTS, global, entry.prefs);
    merged.hidden = [...new Set([...(global.hidden || []), ...(entry.prefs.hidden || [])])];
    merged.dark.keep = [...new Set([...((global.dark && global.dark.keep) || []), ...((entry.prefs.dark && entry.prefs.dark.keep) || [])])];
    return sanitizePrefs(merged);
  }

  const FONT_CHARS = /^[\w .,'"\-–()]+$/;

  function cssString(s) {
    return String(s).replace(/["\\\n\r]/g, '');
  }

  function sanitizePrefs(p) {
    const out = merge(DEFAULTS, p);
    out.enabled = p.enabled !== false;
    out.theme = THEMES.includes(out.theme) ? out.theme : 'off';
    out.brightness = clamp(out.brightness, 40, 160, 100);
    out.contrast = clamp(out.contrast, 40, 160, 100);
    out.grayscale = Boolean(out.grayscale);
    const f = out.font;
    f.family = typeof f.family === 'string' && FONT_CHARS.test(f.family.trim()) ? f.family.trim().slice(0, 80) : '';
    f.size = clamp(f.size, 50, 250, 100);
    f.lineHeight = f.lineHeight === 0 ? 0 : clamp(f.lineHeight, 1, 3, 0);
    f.letterSpacing = clamp(f.letterSpacing, -10, 50, 0);
    f.weight = f.weight === 'normal' || f.weight === 'bold' ? f.weight : '';
    f.keepCode = f.keepCode !== false;
    const g = out.page;
    g.zoom = clamp(g.zoom, 30, 300, 100);
    g.maxWidth = g.maxWidth === 0 ? 0 : clamp(g.maxWidth, 360, 3000, 0);
    for (const k of ['noAnimations', 'noSticky', 'hideImages', 'underlineLinks', 'highlightLinks', 'unlock', 'rightClick', 'dismissOverlays']) g[k] = Boolean(g[k]);
    out.dark.images = out.dark.images !== false;
    out.dark.keep = (Array.isArray(out.dark.keep) ? out.dark.keep : []).filter(safeSelector).slice(0, 100);
    out.quick = cleanQuick(out.quick);
    out.css = typeof out.css === 'string' ? out.css.slice(0, 20000) : '';
    out.hidden = (Array.isArray(out.hidden) ? out.hidden : []).filter(safeSelector).slice(0, 300);
    return out;
  }

  function cleanQuick(q) {
    const out = {};
    if (!isPlainObject(q)) return out;
    for (const id of Object.keys(q).slice(0, 200)) {
      if (/^[a-z0-9-]{1,40}$/.test(id) && typeof q[id] === 'boolean') out[id] = q[id];
    }
    return out;
  }

  function safeSelector(s) {
    return typeof s === 'string' && s.length > 0 && s.length < 800 && !/[{}]|\/\*|<\/?style/i.test(s);
  }

  // Text that should follow the chosen font. Icon fonts and code are skipped.
  const SKIP_FONT = [
    'i', 'code', 'pre', 'kbd', 'samp', 'tt', 'svg', 'svg *', '[class*="icon" i]', '[class^="fa" i]', '[class*=" fa-"]',
    '[class*="glyph" i]', '[class*="material-" i]', '[class*="emoji" i]', '[data-icon]', '[class*="symbol" i]',
    'mt-panel'
  ];

  function fontRules(f) {
    const body = [];
    if (f.family) {
      const stack = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui)$/.test(f.family)
        ? f.family
        : `"${cssString(f.family)}", system-ui, sans-serif`;
      body.push(`font-family:${stack}!important`);
    }
    if (f.lineHeight) body.push(`line-height:${f.lineHeight}!important`);
    if (f.letterSpacing) body.push(`letter-spacing:${(f.letterSpacing / 100).toFixed(3)}em!important`);
    if (f.weight) body.push(`font-weight:${f.weight === 'bold' ? 700 : 400}!important`);
    const rules = [];
    if (body.length) {
      const skip = f.keepCode ? `:not(${SKIP_FONT.join(',')})` : ':not(mt-panel)';
      rules.push(`:root :where(body, body *)${skip}{${body.join(';')}}`);
    }
    if (f.size !== 100) rules.push(`html{font-size:${f.size}%!important;-webkit-text-size-adjust:${f.size}%!important}`);
    return rules;
  }

  function filterChain(p, invert) {
    const parts = [];
    if (invert) parts.push('invert(1) hue-rotate(180deg)');
    if (p.theme === 'sepia') parts.push('sepia(.55)');
    if (p.grayscale) parts.push('grayscale(1)');
    if (p.brightness !== 100) parts.push(`brightness(${p.brightness / 100})`);
    if (p.contrast !== 100) parts.push(`contrast(${p.contrast / 100})`);
    return parts.join(' ');
  }

  // Whether the colours should be flipped. `pageIsDark` is what the content
  // script saw on an earlier visit or just now (undefined if not known yet).
  function shouldInvert(theme, pageIsDark) {
    if (theme === 'dark') return pageIsDark !== true;
    if (theme === 'light') return pageIsDark === true;
    return false;
  }

  function buildCss(prefs, opts = {}) {
    const p = sanitizePrefs(prefs);
    if (!p.enabled) return '';
    const invert = Boolean(opts.invert);
    const rules = [];

    const filter = filterChain(p, invert);
    if (filter) {
      rules.push(`html{filter:${filter}!important}`);
      if (invert) {
        rules.push(':where(html){background-color:#fff}');
        // Pictures and video keep their real colours; the double flip cancels out.
        if (p.dark.images) {
          rules.push('img,picture,video,canvas,embed,object,svg image,[style*="background-image"]{filter:invert(1) hue-rotate(180deg)!important}');
          rules.push('img img,picture img,video video{filter:none!important}');
        }
        // Groups the person marked "keep your own colours".
        for (const sel of p.dark.keep) {
          rules.push(`${sel}{filter:invert(1) hue-rotate(180deg)!important}`);
          rules.push(`${sel} :is(img,picture,video,canvas,embed,object,svg image,[style*="background-image"]){filter:none!important}`);
        }
      }
    }

    rules.push(...fontRules(p.font));

    const g = p.page;
    if (g.zoom !== 100) rules.push(`html{zoom:${g.zoom}%!important}`);
    if (g.maxWidth) rules.push(`body{max-width:${g.maxWidth}px!important;margin-left:auto!important;margin-right:auto!important}`);
    if (g.noAnimations) rules.push('*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}');
    if (g.noSticky) rules.push('[data-mt-flat]{position:static!important}');
    if (g.hideImages) rules.push('img,picture,video,svg image,[style*="background-image"]{visibility:hidden!important}');
    if (g.underlineLinks) rules.push('a[href]{text-decoration:underline!important}');
    if (g.highlightLinks) rules.push('a[href]{background-color:rgba(255,224,0,.35)!important;color:inherit}');
    const runs = (opts.quick || []).map((q) => q.run);
    if (g.unlock || runs.includes('allowCopy')) rules.push('*{-webkit-user-select:text!important;user-select:text!important}');
    // Pages stop right-click on pictures with pointer-events:none; give them back.
    if (g.unlock || g.rightClick || runs.includes('allowCopy') || runs.includes('allowRightClick')) {
      rules.push('img,picture,video,canvas,svg{pointer-events:auto!important;-webkit-user-drag:auto!important;-webkit-touch-callout:default!important}');
    }

    for (const sel of p.hidden) rules.push(`${sel}{display:none!important}`);
    for (const q of opts.quick || []) for (const sel of q.css || []) if (safeSelector(sel)) rules.push(`${sel}{display:none!important}`);
    if (p.css) rules.push(p.css.replace(/<\/?style[^>]*>/gi, ''));
    return rules.join('\n');
  }

  // QuickTweaks that are switched on and apply to this host.
  function activeQuick(prefs, catalog, host) {
    const h = normalizeHost(host);
    return (catalog || []).filter((q) => prefs.quick && prefs.quick[q.id] === true &&
      (!q.sites.length || q.sites.some((d) => h === d || h.endsWith('.' + d))));
  }

  // Anything coming from outside (an imported file, old storage) goes through here.
  function sanitizeSettings(raw) {
    const out = { version: 1, global: {}, sites: {}, ui: { edgeTab: true } };
    if (!isPlainObject(raw)) return out;
    // Keep only known keys, with values run through the full sanitiser.
    const keep = (prefs) => {
      if (!isPlainObject(prefs)) return {};
      const full = sanitizePrefs(merge(DEFAULTS, prefs));
      const result = {};
      const walk = (src, dst, ref, def) => {
        for (const key of Object.keys(src)) {
          if (!Object.prototype.hasOwnProperty.call(def, key)) continue;
          if (key === 'quick') { const q = cleanQuick(src.quick); if (Object.keys(q).length) dst.quick = q; continue; }
          if (isPlainObject(def[key])) {
            if (!isPlainObject(src[key])) continue;
            dst[key] = {};
            walk(src[key], dst[key], ref[key], def[key]);
            if (!Object.keys(dst[key]).length) delete dst[key];
          } else {
            dst[key] = ref[key];
          }
        }
      };
      walk(prefs, result, full, DEFAULTS);
      return result;
    };
    out.global = keep(raw.global);
    if (isPlainObject(raw.sites)) {
      for (const host of Object.keys(raw.sites).slice(0, 3000)) {
        const key = normalizeHost(host);
        if (/^[a-z0-9.-]+$/.test(key) && key.length < 254) out.sites[key] = keep(raw.sites[host]);
      }
    }
    if (isPlainObject(raw.ui) && raw.ui.edgeTab === false) out.ui.edgeTab = false;
    return out;
  }

  // Write one value into a partial prefs object, e.g. setPath(p, 'font.size', 120).
  function setPath(obj, path, value) {
    const keys = path.split('.');
    let node = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      if (!isPlainObject(node[keys[i]])) node[keys[i]] = {};
      node = node[keys[i]];
    }
    node[keys[keys.length - 1]] = value;
    return obj;
  }

  function luminance(r, g, b) {
    const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }

  // "rgb(12, 12, 12)" / "rgba(0,0,0,0)" -> { r, g, b, a } or null
  function parseColor(text) {
    const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)$/.exec(String(text).trim());
    if (!m) return null;
    let a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return { r: +m[1], g: +m[2], b: +m[3], a };
  }

  return {
    DEFAULTS, THEMES, merge, normalizeHost, hostChain, siteEntry, effective, sanitizePrefs, sanitizeSettings,
    safeSelector, buildCss, activeQuick, shouldInvert, setPath, luminance, parseColor, filterChain
  };
});
