// Save any picture as a clean PNG: converts WebP/AVIF/JPEG to PNG, keeps transparency, can
// remove a flat background, and sees through invisible layers that sit on top of pictures.
(() => {
  'use strict';
  const E = globalThis.ManyTweaks;
  if (!E || !E.runtime) return;
  const RT = E.runtime;

  const MAX_PIXELS = 64e6;

  // ---- finding the picture ------------------------------------------------

  const urlOf = (value) => {
    const m = /url\((['"]?)(.*?)\1\)/.exec(value || '');
    return m ? m[2] : '';
  };

  function describe(el) {
    if (el.localName === 'mt-panel' || el.localName === 'mt-toast') return null;
    if (el.localName === 'img') {
      const src = el.currentSrc || el.src;
      return src ? { el, kind: 'img', src, name: el.alt || '' } : null;
    }
    if (el.localName === 'canvas') return { el, kind: 'canvas', name: el.getAttribute('aria-label') || '' };
    if (el.localName === 'video') return { el, kind: 'video', name: el.title || '' };
    if (el instanceof SVGSVGElement) return { el, kind: 'svg', name: el.getAttribute('aria-label') || '' };
    const bg = urlOf(getComputedStyle(el).backgroundImage);
    if (bg) return { el, kind: 'img', src: new URL(bg, location.href).href, name: el.getAttribute('aria-label') || '' };
    return null;
  }

  // Everything under the pointer, top to bottom, so a transparent cover does not hide the picture.
  function findAt(x, y) {
    for (const el of document.elementsFromPoint(x, y)) {
      const found = describe(el);
      if (found) return found;
    }
    // Pictures with pointer-events:none are invisible to elementsFromPoint; check their boxes.
    let best = null;
    let bestArea = Infinity;
    for (const el of document.querySelectorAll('img,canvas,video,svg')) {
      const r = el.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom || r.width < 2 || r.height < 2) continue;
      if (getComputedStyle(el).visibility === 'hidden') continue;
      const found = describe(el);
      if (found && r.width * r.height < bestArea) { best = found; bestArea = r.width * r.height; }
    }
    return best;
  }

  // ---- getting its pixels -------------------------------------------------

  const toBase64Blob = (b64, mime) => {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  };

  async function fetchBlob(url) {
    if (/^(data|blob):/.test(url)) return (await fetch(url)).blob();
    try {
      // Same-origin or CORS-friendly pictures come straight from the page.
      const res = await fetch(url, { credentials: 'include' });
      if (res.ok) return await res.blob();
    } catch { /* fall through to the background */ }
    const reply = await chrome.runtime.sendMessage({ type: 'mt-fetch', url });
    if (!reply || !reply.ok) throw new Error((reply && reply.error) || 'could not download the picture');
    return toBase64Blob(reply.data, reply.mime);
  }

  async function bitmapFromBlob(blob) {
    if (blob.type === 'image/svg+xml' || /svg/.test(blob.type)) {
      const url = URL.createObjectURL(blob);
      try {
        const img = new Image();
        img.decoding = 'async';
        img.src = url;
        await img.decode();
        const w = img.naturalWidth || 512;
        const h = img.naturalHeight || 512;
        const scale = Math.max(1, Math.min(4, 2048 / Math.max(w, h)));
        const c = document.createElement('canvas');
        c.width = Math.round(w * scale);
        c.height = Math.round(h * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        return c;
      } finally { URL.revokeObjectURL(url); }
    }
    return createImageBitmap(blob);
  }

  async function pixelsOf(found) {
    if (found.kind === 'canvas') return found.el;
    if (found.kind === 'video') {
      const v = found.el;
      if (!v.videoWidth) throw new Error('the video has not loaded a frame yet');
      const c = document.createElement('canvas');
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      c.getContext('2d').drawImage(v, 0, 0);
      return c;
    }
    if (found.kind === 'svg') {
      const clone = found.el.cloneNode(true);
      if (!clone.getAttribute('xmlns')) clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      const r = found.el.getBoundingClientRect();
      if (!clone.getAttribute('width')) clone.setAttribute('width', Math.round(r.width) || 512);
      if (!clone.getAttribute('height')) clone.setAttribute('height', Math.round(r.height) || 512);
      return bitmapFromBlob(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }));
    }
    return bitmapFromBlob(await fetchBlob(found.src));
  }

  // ---- cleaning -----------------------------------------------------------

  // Clear the flat colour the picture sits on. Only runs when all four corners agree, so a photo is
  // never eaten. Works by flood-filling inwards from the edges.
  function removeFlatBackground(ctx, w, h, tolerance = 36) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const at = (x, y) => (y * w + x) * 4;
    const corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)];
    if (corners.some((i) => d[i + 3] < 8)) return { changed: false, reason: 'already transparent' };
    const ref = [0, 1, 2].map((k) => Math.round(corners.reduce((n, i) => n + d[i + k], 0) / 4));
    const near = (i) => Math.abs(d[i] - ref[0]) + Math.abs(d[i + 1] - ref[1]) + Math.abs(d[i + 2] - ref[2]) <= tolerance;
    if (!corners.every(near)) return { changed: false, reason: 'no single flat background' };
    const seen = new Uint8Array(w * h);
    const stack = [];
    const push = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const k = y * w + x;
      if (seen[k] || !near(k * 4)) return;
      seen[k] = 1;
      stack.push(k);
    };
    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
    for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
    let cleared = 0;
    while (stack.length) {
      const k = stack.pop();
      d[k * 4 + 3] = 0;
      cleared++;
      const x = k % w;
      const y = (k - x) / w;
      push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
    }
    // Soften the one-pixel rim so edges do not keep a halo of the old colour.
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const k = y * w + x;
        if (seen[k]) continue;
        if (seen[k - 1] || seen[k + 1] || seen[k - w] || seen[k + w]) d[k * 4 + 3] = Math.min(d[k * 4 + 3], 150);
      }
    }
    ctx.putImageData(img, 0, 0);
    return { changed: cleared > 0, cleared };
  }

  async function toPngBlob(source, removeBg) {
    const w = source.width;
    const h = source.height;
    if (!w || !h) throw new Error('the picture is empty');
    if (w * h > MAX_PIXELS) throw new Error('the picture is too large to convert');
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: removeBg });
    ctx.drawImage(source, 0, 0);
    let note = '';
    if (removeBg) {
      const r = removeFlatBackground(ctx, w, h);
      if (!r.changed) note = r.reason === 'already transparent' ? ' (it already had a transparent background)' : ' (no flat background found, saved as is)';
    }
    const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
    if (!blob) throw new Error('the browser could not encode the picture');
    return { blob, note };
  }

  // ---- saving -------------------------------------------------------------

  function fileName(found) {
    let base = '';
    try { base = decodeURIComponent((new URL(found.src || '', location.href).pathname.split('/').pop() || '')).replace(/\.[a-z0-9]{2,5}$/i, ''); } catch { /* none */ }
    base = base || found.name || 'picture';
    base = base.replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'picture';
    return base + '.png';
  }

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    a.style.display = 'none';
    (document.body || document.documentElement).append(a);
    a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000);
  }

  let toastHost = null;
  let toastTimer = 0;
  function toast(text, bad) {
    if (!toastHost) {
      toastHost = document.createElement('mt-toast');
      const root = toastHost.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = '.t{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);max-width:min(90vw,420px);padding:9px 14px;border-radius:8px;font:13px/1.4 system-ui,sans-serif;color:#fff;background:#1f2937;box-shadow:0 6px 24px rgba(0,0,0,.3);z-index:2147483647}.t.bad{background:#b42318}';
      const t = document.createElement('div');
      t.className = 't';
      root.append(style, t);
    }
    const t = toastHost.shadowRoot.querySelector('.t');
    t.textContent = text;
    t.classList.toggle('bad', Boolean(bad));
    document.documentElement.append(toastHost);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastHost.remove(), bad ? 5000 : 2800);
  }

  async function save(found, removeBg) {
    try {
      const source = await pixelsOf(found);
      const { blob, note } = await toPngBlob(source, removeBg);
      const name = fileName(found);
      download(blob, name);
      toast('Saved ' + name + note);
      return { ok: true, name };
    } catch (err) {
      toast('Could not save that picture: ' + (err && err.message ? err.message : err), true);
      return { ok: false, error: String(err && err.message || err) };
    }
  }

  // ---- point and click ----------------------------------------------------

  let picking = null;

  function pickImage(removeBg) {
    if (picking) picking.stop();
    const host = document.createElement('mt-toast');
    const root = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = '.box{position:fixed;pointer-events:none;border:2px solid #0a7d6c;background:rgba(10,125,108,.18);border-radius:3px;display:none;z-index:2147483647}.tip{position:fixed;top:12px;left:50%;transform:translateX(-50%);padding:7px 12px;border-radius:8px;font:13px system-ui,sans-serif;color:#fff;background:#1f2937;z-index:2147483647;pointer-events:none}';
    const box = document.createElement('div');
    box.className = 'box';
    const tip = document.createElement('div');
    tip.className = 'tip';
    tip.textContent = 'Click a picture to save it as PNG. Esc to cancel.';
    root.append(style, box, tip);
    document.documentElement.append(host);

    let current = null;
    const move = (e) => {
      current = findAt(e.clientX, e.clientY);
      if (!current) { box.style.display = 'none'; return; }
      const r = current.el.getBoundingClientRect();
      Object.assign(box.style, { display: 'block', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    };
    const swallow = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
    const click = (e) => {
      swallow(e);
      const found = findAt(e.clientX, e.clientY);
      if (!found) { toast('No picture under the pointer.', true); return; }
      stop();
      save(found, removeBg);
    };
    const key = (e) => { if (e.key === 'Escape') { swallow(e); stop(); } };
    const stop = () => {
      window.removeEventListener('mousemove', move, true);
      window.removeEventListener('click', click, true);
      window.removeEventListener('mousedown', swallow, true);
      window.removeEventListener('mouseup', swallow, true);
      window.removeEventListener('keydown', key, true);
      host.remove();
      picking = null;
    };
    window.addEventListener('mousemove', move, true);
    window.addEventListener('click', click, true);
    window.addEventListener('mousedown', swallow, true);
    window.addEventListener('mouseup', swallow, true);
    window.addEventListener('keydown', key, true);
    picking = { stop };
  }

  RT.pickImage = pickImage;
  RT.saveImageUrl = (src, removeBg) => save({ kind: 'img', src, name: '' }, removeBg);

  // The right-click menu item comes from the background; remember where the click happened so a
  // picture hidden under an invisible layer is still found.
  let last = null;
  window.addEventListener('contextmenu', (e) => { last = { x: e.clientX, y: e.clientY }; }, true);

  chrome.runtime.onMessage.addListener((msg, sender, respond) => {
    if (sender.id !== chrome.runtime.id || !msg || msg.type !== 'save-image') return;
    let found = null;
    if (last) found = findAt(last.x, last.y);
    if (!found || (found.src && msg.src && found.kind === 'img' && found.src !== msg.src && !document.querySelector(`img[src="${CSS.escape(msg.src)}"]`))) {
      found = { kind: 'img', src: msg.src, name: '' };
    }
    save(found, Boolean(msg.removeBg)).then(respond);
    return true;
  });
})();
