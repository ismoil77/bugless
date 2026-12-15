// One menu for every text box on the page: "/" commands, "@" people, "#" steps and scenarios, as in Slack, Linear and Discord.
// attachSuggest(textarea, options) turns it on for a box: the chat composer, the "Спросить Claude" box under a step, a mark's words.
// The menu filters by what follows the sign; ↑/↓ move, Enter or Tab puts it in, Esc closes, a click picks.
// It is placed by Floating UI at the line being typed, flips and shifts so it is never cut off by the window.
// Loaded by page.html as a classic script: it shares the global scope with the other page/*.js, in the order listed there.
'use strict';

// options:
//   commands: () => [{ id, words: ['почему', 'why'], label, hint, icon }]   what "/" lists (only at the start of the box)
//   onCommand(item, textarea): picking a command does this instead of putting "/word " into the text
//   people: true | { claude: true }   what "@" lists;   refs: true   what "#" lists
//   placement: 'top-start' (the chat, at the bottom of the screen) or 'bottom-start' (the default)
const suggest = (() => {
  const node = el('div', { class: 'sg', role: 'listbox', id: 'bugless-suggest' });
  const popover = typeof node.showPopover === 'function';
  if (popover) node.setAttribute('popover', 'manual'); // the top layer: above the drawers and a modal dialog
  else node.hidden = true;
  let cur = null; // { t, opts, items, at, from, kind, stop }

  // Where the caret's line is in the box: a hidden copy of the box with the text up to the caret.
  const mirror = el('div', { 'aria-hidden': 'true' });
  const COPY = ['boxSizing', 'width', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
    'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderStyle', 'textTransform', 'wordSpacing', 'tabSize'];
  function caretLine(t) {
    const cs = getComputedStyle(t), r = t.getBoundingClientRect();
    for (const p of COPY) mirror.style[p] = cs[p];
    Object.assign(mirror.style, { position: 'fixed', left: '-9999px', top: '0', visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', height: 'auto' });
    const mark = el('span', {}, '​');
    mirror.replaceChildren(document.createTextNode(t.value.slice(0, t.selectionStart)), mark);
    document.body.append(mirror);
    const lh = parseFloat(cs.lineHeight) || 20;
    const y = r.top + mark.offsetTop - t.scrollTop;
    mirror.remove();
    const top = Math.max(r.top, Math.min(y, r.bottom - lh));
    return { x: r.left, y: top, left: r.left, top, right: r.right, bottom: top + lh, width: r.width, height: lh };
  }

  function sourceFor(t, opts) {
    const pos = t.selectionStart, before = t.value.slice(0, pos);
    if (t.selectionEnd !== pos) return null;
    let m = opts.commands && before.match(/^\s*\/([\p{L}-]*)$/u);
    if (m) {
      const q = m[1].toLowerCase();
      const list = opts.commands().filter((c) => !q || c.words.some((w) => w.startsWith(q)))
        .sort((a, b) => Number(!a.words.includes(q)) - Number(!b.words.includes(q))); // an exact word first
      return { kind: 'cmd', from: before.indexOf('/'), list };
    }
    m = opts.people && before.match(/(^|\s)@([\p{L}\p{N}_.-]*)$/u);
    if (m) {
      const q = m[2].toLowerCase();
      const online = new Set(people.map((p) => String(p.name).toLowerCase()));
      const names = [...new Set([...people.map((p) => p.name), ...reviewsList.map((r) => r.name)].filter((n) => n && !isMe(n) && !(opts.people.claude && n.toLowerCase() === 'claude')))];
      const list = [...(opts.people.claude ? [{ id: 'Claude', claude: true, label: 'Claude', hint: T.cmd.claude[1], put: '@Claude ' }] : []),
        ...names.map((n) => ({ id: n, person: n, label: n, hint: online.has(n.toLowerCase()) ? T.sgOnline : '', put: '@' + n + ' ' }))]
        .filter((x) => x.label.toLowerCase().startsWith(q) || x.label.toLowerCase().includes(' ' + q));
      // Nobody else yet: say so and how to call someone, instead of a menu that silently stays shut.
      if (!list.length && !q) list.push({ id: 'none', empty: true, label: T.sgNobody });
      return { kind: 'people', from: pos - m[2].length - 1, list };
    }
    m = opts.refs && before.match(/(^|\s)#([\d.]*)$/u);
    if (m) {
      const scs = steps.scenarios.map((sc, i) => ({ ref: String(i + 1), label: sc.title, hint: T.refScenario, sc: true }));
      const sts = order.map((id) => ({ ref: els[id].index, label: String(findStep(id)?.do || '').replace(/`/g, ''), hint: scenarioOfRef(els[id].index) }));
      const list = [...scs, ...sts].filter((x) => x.ref.startsWith(m[2])).map((x) => ({ ...x, id: '#' + x.ref, put: '#' + x.ref + ' ' })).slice(0, 40);
      return { kind: 'refs', from: pos - m[2].length - 1, list };
    }
    return null;
  }
  const scenarioOfRef = (ref) => steps.scenarios[Number(ref.split('.')[0]) - 1]?.title || '';

  function lead(it, kind) {
    if (it.empty) return el('span', { class: 'sg-ic' }, icon('share'));
    if (kind === 'people') return avatar(it.claude ? 'Claude' : it.person, 'sm');
    if (kind === 'refs') return el('span', { class: 'sg-ref' + (it.sc ? ' sc' : '') }, '#' + it.ref);
    return el('span', { class: 'sg-ic' }, icon(it.icon || 'spark'));
  }
  function paint() {
    if (!cur || !cur.items.length) return close();
    const { items, at, kind } = cur;
    node.replaceChildren(
      el('div', { class: 'sg-head' }, T.sgHead[kind]),
      el('div', { class: 'sg-list' }, ...items.map((it, i) => el('div', { class: 'sg-item' + (i === at ? ' on' : '') + (it.empty ? ' sg-empty' : ''), role: 'option', id: 'sg-' + i, 'aria-selected': String(i === at),
        onmousedown: (e) => e.preventDefault(), // the box keeps the focus
        onclick: () => pick(i), onmousemove: () => { if (cur.at !== i) (cur.at = i, mark()); } },
        lead(it, kind),
        el('span', { class: 'sg-label' }, it.label),
        it.hint ? el('span', { class: 'sg-hint' }, it.hint) : null,
        kind === 'cmd' ? el('kbd', { class: 'sg-key' }, '/' + it.words[0]) : null))),
      el('div', { class: 'sg-foot' }, el('span', {}, el('kbd', {}, '↑'), el('kbd', {}, '↓'), ' ', T.sgMove), el('span', {}, el('kbd', {}, 'Enter'), ' ', T.sgPick), el('span', {}, el('kbd', {}, 'Esc'), ' ', T.sgClose)));
    if (popover) { if (!node.matches(':popover-open')) node.showPopover(); } else (node.hidden = false);
    cur.t.setAttribute('aria-expanded', 'true');
    mark();
    place();
    if (!cur.stop) {
      const t = cur.t;
      cur.stop = FloatingUIDOM.autoUpdate({ getBoundingClientRect: () => caretLine(t), contextElement: t }, node, place);
    }
  }
  function mark() {
    [...node.querySelectorAll('.sg-item')].forEach((n, i) => (n.classList.toggle('on', i === cur.at), n.setAttribute('aria-selected', String(i === cur.at))));
    cur.t.setAttribute('aria-activedescendant', 'sg-' + cur.at);
    node.querySelector('.sg-item.on')?.scrollIntoView({ block: 'nearest' });
  }
  function place() {
    if (!cur) return;
    const t = cur.t, { computePosition, offset, flip, shift, size } = FloatingUIDOM;
    const ref = { getBoundingClientRect: () => caretLine(t), contextElement: t };
    computePosition(ref, node, { strategy: 'fixed', placement: cur.opts.placement || 'bottom-start',
      middleware: [offset(6), flip({ padding: 8 }), shift({ padding: 8 }),
        size({ padding: 8, apply: ({ availableHeight, availableWidth, elements }) => Object.assign(elements.floating.style, {
          maxHeight: Math.max(140, Math.min(360, availableHeight)) + 'px', width: Math.min(availableWidth, Math.max(360, Math.min(460, t.getBoundingClientRect().width))) + 'px' }) })] })
      .then(({ x, y, placement }) => { Object.assign(node.style, { left: x + 'px', top: y + 'px' }); node.dataset.side = placement.split('-')[0]; });
  }
  function close() {
    if (cur) { cur.stop?.(); cur.t.removeAttribute('aria-activedescendant'); cur.t.setAttribute('aria-expanded', 'false'); }
    cur = cur && { ...cur, items: [], stop: null };
    if (popover) { if (node.matches(':popover-open')) node.hidePopover(); } else node.hidden = true;
  }
  function refresh(t, opts) {
    const s = sourceFor(t, opts);
    if (!s || !s.list.length) { if (cur?.t === t) close(); return; }
    if (cur?.t !== t) close();
    const keep = cur?.t === t && cur.kind === s.kind && cur.items.length ? cur.stop : null;
    if (cur?.t === t && !keep) cur.stop?.();
    cur = { t, opts, items: s.list, at: 0, from: s.from, kind: s.kind, stop: keep };
    paint();
  }
  function pick(i) {
    if (!cur) return;
    const { t, opts, from, kind } = cur, it = cur.items[i];
    if (!it) return;
    close();
    if (it.empty) return;
    if (kind === 'cmd' && opts.onCommand) {
      t.value = t.value.slice(0, from) + t.value.slice(t.selectionStart).replace(/^\s+/, '');
      t.selectionStart = t.selectionEnd = from;
      opts.onCommand(it, t);
    } else {
      const put = kind === 'cmd' ? '/' + it.words[0] + ' ' : it.put;
      const rest = t.value.slice(t.selectionStart).replace(/^\s+/, '');
      t.value = t.value.slice(0, from) + put + rest;
      t.selectionStart = t.selectionEnd = from + put.length;
    }
    t.focus();
    t.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function attach(t, opts) {
    t.setAttribute('aria-autocomplete', 'list');
    t.setAttribute('aria-controls', node.id);
    t.setAttribute('aria-expanded', 'false');
    if (!node.isConnected) document.body.append(node);
    t.addEventListener('input', () => refresh(t, opts));
    t.addEventListener('click', () => refresh(t, opts));
    t.addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') refresh(t, opts); });
    t.addEventListener('blur', () => setTimeout(() => { if (cur?.t === t && document.activeElement !== t) close(); }, 150));
    // Capture: the box's own keys (Enter sends, Esc closes the drawer or the mark) wait while the menu is open.
    t.addEventListener('keydown', (e) => {
      if (!cur || cur.t !== t || !cur.items.length || e.isComposing) return;
      const n = cur.items.length;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') cur.at = (cur.at + (e.key === 'ArrowDown' ? 1 : -1) + n) % n, mark();
      else if (((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') && cur.items[cur.at]?.empty) return close(); // "nobody here": the key does its usual thing
      else if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') pick(cur.at);
      else if (e.key === 'Escape') close();
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);
  }
  return { attach, close, isOpen: () => !!cur?.items.length };
})();
const attachSuggest = suggest.attach;
