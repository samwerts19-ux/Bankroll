import { isVowel } from '../core/tiles.js';

/** Tiny element builder: h('div.cls', {attrs}, ...children) */
export function h(tag, attrs = {}, ...children) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
    children.unshift(attrs);
    attrs = {};
  }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className += ` ${v}`;
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function tile(ch, opts = {}) {
  const el = h(opts.button ? 'button.tile' : 'div.tile', { 'aria-label': opts.label ?? ch, type: opts.button ? 'button' : null, onclick: opts.onclick });
  el.textContent = ch;
  if (opts.small) el.classList.add('small');
  if (isVowel(ch)) el.classList.add('vowel');
  return el;
}

export function toast(msg, ms = 1800) {
  const el = h('div.toast', { role: 'status' }, msg);
  document.body.append(el);
  el.animate([{ opacity: 0, transform: 'translate(-50%, 12px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 180, easing: 'ease-out' });
  setTimeout(() => {
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200 }).finished.then(() => el.remove());
  }, ms);
}
