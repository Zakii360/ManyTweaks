// "Hide an element": point at something, press Enter or click, and it is gone
// on this site from then on. Up/Down arrows move to the parent or child.
(() => {
  'use strict';
  const E = globalThis.ManyTweaks;
  if (!E || !E.runtime) return;
  const RT = E.runtime;

  const stable = (s) => s && s.length < 40 && !/\d{4,}|^[a-z]{1,2}-?[0-9a-f]{5,}$/i.test(s);
  const unique = (sel) => { try { return document.querySelectorAll(sel).length === 1; } catch { return false; } };

  function part(el) {
    const tag = el.localName;
    if (el.id && stable(el.id)) return '#' + CSS.escape(el.id);
    const classes = [...el.classList].filter(stable).slice(0, 2).map((c) => '.' + CSS.escape(c)).join('');
    let out = tag + classes;
    const parent = el.parentElement;
    if (parent && !classes) {
      const same = [...parent.children].filter((c) => c.localName === tag);
      if (same.length > 1) out += `:nth-of-type(${same.indexOf(el) + 1})`;
    }
    return out;
  }

  function selectorFor(el) {
    const chain = [];
    for (let node = el; node && node.nodeType === 1 && node !== document.documentElement; node = node.parentElement) {
      chain.unshift(part(node));
      const sel = chain.join(' > ');
      if ((node.id && stable(node.id)) || unique(sel)) return sel;
    }
    return chain.join(' > ');
  }

  let active = null;

  function pick(onDone, kind) {
    if (active) return;
    const box = document.createElement('div');
    const tip = document.createElement('div');
    box.setAttribute('data-mt-ui', '');
    tip.setAttribute('data-mt-ui', '');
    box.style.cssText = 'position:fixed;z-index:2147483646;pointer-events:none;outline:2px solid #e5484d;background:rgba(229,72,77,.16);display:none;border-radius:2px';
    tip.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;left:50%;top:12px;transform:translateX(-50%);padding:7px 12px;font:13px system-ui,sans-serif;color:#fff;background:#202124;border-radius:6px;box-shadow:0 2px 10px rgba(0,0,0,.35);max-width:90vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
    document.documentElement.append(box, tip);

    let target = null;
    const history = [];

    const show = () => {
      if (!target) { box.style.display = 'none'; tip.textContent = kind === 'keep' ? 'Point at the part that looks wrong in dark mode. Esc to cancel.' : 'Point at something. Esc to cancel.'; return; }
      const r = target.getBoundingClientRect();
      Object.assign(box.style, { display: 'block', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      tip.textContent = `${selectorFor(target)}   (Enter or click to ${kind === 'keep' ? 'keep its colours' : 'hide'}, ↑ ↓ to resize the pick)`;
    };

    const over = (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (!el || el === document.documentElement || el === document.body || el.closest('mt-panel,[data-mt-ui]')) return;
      target = el;
      history.length = 0;
      show();
    };

    const finish = (commit) => {
      document.removeEventListener('mousemove', over, true);
      document.removeEventListener('click', click, true);
      document.removeEventListener('keydown', key, true);
      box.remove();
      tip.remove();
      active = null;
      if (commit && target) (kind === 'keep' ? RT.addKeep : RT.addHidden)(selectorFor(target));
      onDone && onDone(Boolean(commit && target));
    };

    const click = (e) => {
      if (!target) return;
      e.preventDefault();
      e.stopPropagation();
      finish(true);
    };

    const key = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); finish(false); }
      else if (e.key === 'Enter' && target) { e.preventDefault(); finish(true); }
      else if (e.key === 'ArrowUp' && target && target.parentElement && target.parentElement !== document.body) {
        e.preventDefault(); history.push(target); target = target.parentElement; show();
      } else if (e.key === 'ArrowDown' && history.length) {
        e.preventDefault(); target = history.pop(); show();
      }
    };

    document.addEventListener('mousemove', over, true);
    document.addEventListener('click', click, true);
    document.addEventListener('keydown', key, true);
    active = { cancel: () => finish(false) };
    show();
  }

  RT.pick = pick;
})();
