// Shared state and helpers: the language, $, el, icon, rich text, safe links; toasts.
// Loaded by page.html as a classic script: it shares the global scope with the other page/*.js, in the order listed there.
'use strict';

const LANG = localStorage.getItem('bugless:lang') || 'ru'; // Russian first; EN stays one click away
const T = STRINGS[LANG];
const STATUSES = ['pass', 'issue', 'fail', 'skip'];
const STATUS_ICON = { pass: 'check', issue: 'bang', fail: 'x', skip: 'minus' };
const KEY_STATUS = { 1: 'pass', 2: 'issue', 3: 'fail', s: 'skip' };
const NS = 'http://www.w3.org/2000/svg';
const $ = (id) => document.getElementById(id);
// No javascript: or file: links from steps.json. A guest of a shared run opens the app through the developer's proxy,
// unless they took the stand and run it themselves.
let runInfo = {}, reviewer = '';
const ownStand = () => localStorage.getItem('bugless:ownStand') === '1';
const safeUrl = (u) => {
  if (!/^https?:\/\//i.test(u || '')) return null;
  const app = runInfo.app;
  if (!app || !app.to || ownStand()) return u;
  // Whole origins are compared: `:3000` is not the start of `:30001`, and the token must not go to a stranger's site.
  let at, from;
  try { at = new URL(u); from = new URL(app.from); } catch { return u; }
  const loop = (h) => ['localhost', '127.0.0.1', '[::1]'].includes(h);
  if (at.username || at.protocol !== from.protocol || at.port !== from.port || !(at.hostname === from.hostname || (loop(at.hostname) && loop(from.hostname)))) return u;
  const out = new URL(app.to);
  Object.assign(out, { pathname: at.pathname, search: at.search, hash: at.hash }); // part by part: a path like //other.site stays a path
  out.searchParams.set('bugless_t', app.token); // the proxy swaps it for a cookie and drops it from the address
  return out.href;
};

// A Latin letter is taken as typed (QWERTY, Dvorak, AZERTY); on other layouts (Cyrillic…) the key's QWERTY position stands in.
const latinKey = (e) => (/^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : /^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : String(e.key).toLowerCase());

let localNewer = false, runName, steps, order = [], results, activeId, saveTimer, retryTimer, offline = false, foreign = false, finishArmed = false, uploading = 0;
const els = {}; // step id -> { root, node, index, tag, buttons, comment, media }
let notesLast = false; // the last click or focus was inside the general notes, so a paste belongs to them
const scenarios = []; // { root, count, ids }

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  node.append(...children.filter((c) => c != null));
  return node;
}

// Copy text: the clipboard API where the page is secure, else the old way (a guest on plain http over the Wi-Fi).
function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  const t = el('textarea', { value: text, style: 'position:fixed;opacity:0' });
  document.body.append(t);
  t.select();
  const ok = document.execCommand('copy');
  t.remove();
  return ok ? Promise.resolve() : Promise.reject(new Error('copy'));
}

function icon(name) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'i');
  const use = document.createElementNS(NS, 'use');
  use.setAttribute('href', '#i-' + name);
  svg.append(use);
  return svg;
}

// Plain text with `code` spans; everything goes through textContent, never innerHTML.
// Bare addresses and emails become value chips; names in «ёлочках» or "quotes" (a button, a page, a title to search for)
// become name chips: the quotes stay as text, the name inside copies on click.
const BARE = /https?:\/\/[^\s`<>«»"']+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|«([^«»\n]{1,120})»|“([^“”\n]{1,120})”|"([^"\n]{1,120})"/g;
function chips(text) {
  const out = [];
  let at = 0;
  for (const m of text.matchAll(BARE)) {
    const name = m[1] ?? m[2] ?? m[3];
    if (name !== undefined) {
      if (!name.trim()) continue;
      out.push(text.slice(at, m.index), m[0][0], { name }, m[0].slice(-1));
      at = m.index + m[0].length;
      continue;
    }
    const value = m[0].replace(/[.,;:!?)\]»]+$/, ''); // the sentence's own punctuation stays text
    out.push(text.slice(at, m.index), { code: value });
    at = m.index + value.length;
  }
  out.push(text.slice(at));
  return out.filter((x) => x !== '');
}
function rich(text) {
  return String(text || '').split('`').flatMap((part, i) => (i % 2 === 0 ? chips(part) : [{ code: part }])).map((x) => {
    if (typeof x === 'string') return document.createTextNode(x);
    return x.name !== undefined ? chip(x.name, 'name') : chip(x.code);
  }).reduce((out, node, i, all) => {
    // «Name»: the quotes stay glued to a short name, so a line never ends with a lone «.
    const prev = all[i - 1], next = all[i + 1];
    if (node.className === 'name-chip' && node.textContent.length <= 40 && prev?.nodeType === 3 && next?.nodeType === 3) {
      const open = prev.textContent.slice(-1), close = next.textContent[0];
      prev.textContent = prev.textContent.slice(0, -1);
      next.textContent = next.textContent.slice(1);
      out.pop();
      out.push(...(prev.textContent ? [prev] : []), el('span', { class: 'name-wrap' }, open, node, close));
      return out;
    }
    out.push(node);
    return out;
  }, []).filter((n) => n.nodeType !== 3 || n.textContent);
}
// A value to open, type or copy: shown as code, copied on click. A name (kind 'name') keeps the text's own font.
function chip(part, kind) {
  return el(kind === 'name' ? 'span' : 'code', { ...(kind === 'name' ? { class: 'name-chip' } : {}), title: T.copy, onclick: (e) => {
    e.stopPropagation();
    copyText(part).then(() => toast('success', T.copied, { description: part, duration: 2000, icon: 'copy' }), () => {});
  } }, part);
}

// Expected text: one block per line; consecutive "- " lines form one list (blank lines are skipped and do not end it).
const LIST_ITEM = /^\s*-\s+(?=\S)/;
function richLines(text) {
  const out = [];
  let list = null;
  for (const line of String(text || '').split(/\r\n?|\n/)) {
    if (LIST_ITEM.test(line)) {
      if (!list) out.push(list = el('ul'));
      list.append(el('li', {}, ...rich(line.replace(LIST_ITEM, ''))));
    } else if (line.trim()) {
      list = null;
      out.push(el('div', {}, ...rich(line)));
    }
  }
  return out;
}

// --- toasts: same id updates in place (upload progress), newest first, at most three, paused while hovered
const TOAST_ICONS = { default: 'upload', success: 'check', error: 'x', warning: 'alert', info: 'chat' };
const toastItems = new Map(); // id -> { node, timer, remaining, started }
let toastSerial = 0, toastsHovered = false;

// Like Sonner: [avatar or icon] [title, line under it] [Not now] [Action]. A toast about a person shows their avatar;
// one with a choice has both buttons in a row on the right and no X (the second button is the way out).
function toast(type, title, { id = 't' + ++toastSerial, description = '', duration = 4000, progress, icon: iconName, action, cancel, person } = {}) {
  let item = toastItems.get(id);
  if (!item) {
    item = { node: el('div', { class: 'toast', role: type === 'error' ? 'alert' : 'status' }) };
    toastItems.set(id, item);
    $('toasts').prepend(item.node);
  }
  const iconWrap = person ? avatar(person, 'md', { cls: 'toast-av' }) : el('span', { class: 'toast-icon' }, icon(iconName || TOAST_ICONS[type]));
  let bar = null;
  if (progress !== undefined) {
    const fill = el('span', { style: 'width:' + (item.node.querySelector('.toast-bar span')?.style.width || '0%') }); // grow from the old width
    bar = el('div', { class: 'toast-bar' }, fill);
    requestAnimationFrame(() => (fill.style.width = Math.min(1, Math.max(0, progress)) * 100 + '%'));
  }
  item.node.className = 'toast ' + type;
  const buttons = action || cancel ? el('div', { class: 'toast-actions' },
    cancel ? el('button', { class: 'btn btn-sm toast-cancel', type: 'button', onclick: () => (dismissToast(id), cancel.run?.()) }, cancel.label) : null,
    action ? el('button', { class: 'btn btn-primary btn-sm toast-action', type: 'button', onclick: () => (dismissToast(id), action.run()) }, action.label) : null) : null;
  item.node.replaceChildren(...[bar, iconWrap,
    el('div', { class: 'toast-text' }, el('p', { class: 'toast-title' }, title), description ? el('p', { class: 'toast-desc' }, description) : null),
    buttons,
    cancel ? null : el('button', { class: 'toast-close', type: 'button', title: T.close, 'aria-label': T.close, onclick: () => dismissToast(id) }, icon('x'))].filter(Boolean));
  clearTimeout(item.timer);
  item.remaining = duration;
  item.timer = null;
  if (Number.isFinite(duration) && !toastsHovered) startToastTimer(id);
  // Over three: the oldest one with a timer leaves; endless ones (an upload in progress) stay.
  const ids = [...toastItems.keys()];
  for (const old of ids.slice(0, Math.max(0, ids.length - 3))) if (Number.isFinite(toastItems.get(old).remaining)) dismissToast(old);
  return id;
}

function startToastTimer(id) {
  const item = toastItems.get(id);
  item.started = Date.now();
  item.timer = setTimeout(() => dismissToast(id), item.remaining);
}

function dismissToast(id) {
  const item = toastItems.get(id);
  if (!item) return;
  clearTimeout(item.timer);
  item.node.remove();
  toastItems.delete(id);
}

$('toasts').addEventListener('pointerenter', () => {
  toastsHovered = true;
  for (const item of toastItems.values()) if (item.timer) {
    clearTimeout(item.timer);
    item.timer = null;
    item.remaining = Math.max(1000, item.remaining - (Date.now() - item.started));
  }
});
$('toasts').addEventListener('pointerleave', () => {
  toastsHovered = false;
  for (const [id, item] of toastItems) if (Number.isFinite(item.remaining)) startToastTimer(id);
});
