// Together: colours, hiding cursors, a mark on the page (a frame or a point, like a Figma comment), "follow me", the developer as the admin.
// Loaded by page.html as a classic script: it shares the global scope with the other page/*.js, in the order listed there.
'use strict';

// --- Together: colours, hiding cursors, a mark on the page ("look here"), "follow me", and the developer as the admin.
// Colours: each person picks one when they join; one that someone on the page has already cannot be picked.
const PALETTE = ['#e5484d', '#f76b15', '#c29100', '#30a46c', '#12a594', '#0090ff', '#3e63dd', '#8e4ec6', '#d6409f', '#6f6e77'];
const myColor = () => localStorage.getItem('bugless:color') || '';
const takenColors = () => new Map(people.filter((p) => p.color && !isMe(p.name)).map((p) => [p.color, p.name]));
function swatchRow(onPick) {
  const taken = takenColors(), row = el('div', { class: 'swatch-row', role: 'radiogroup', 'aria-label': T.colorPick });
  const paint = () => row.replaceChildren(...PALETTE.map((c) => {
    const who = taken.get(c), on = myColor() === c;
    return el('button', { type: 'button', class: 'swatch-pick' + (on ? ' on' : ''), style: `--c:${c}`, role: 'radio', 'aria-checked': String(on),
      disabled: !!who, title: who ? T.colorTaken(who) : T.colorPick, onclick: () => { localStorage.setItem('bugless:color', c); paint(); onPick && onPick(c); } });
  }));
  paint();
  return row;
}
// A colour I had that someone else took first (the server dropped mine): pick the first free one.
function keepColorFree() {
  const taken = takenColors();
  if (!myColor()) return;
  if (taken.has(myColor())) {
    const free = PALETTE.find((c) => !taken.has(c));
    if (free) localStorage.setItem('bugless:color', free);
  }
}

// Cursors: hide the others', or stop showing mine. Each person decides for themselves.
const cursorPrefs = () => ({ others: localStorage.getItem('bugless:hideCursors') !== '1', mine: localStorage.getItem('bugless:hideMine') !== '1' });

// A mark, like a comment in Figma: press "Метка", then drag a frame around an area or click a point, and write a few words.
// Everyone sees the frame (or a pulsing dot) in the author's colour for a while; the chat keeps a line that brings it back.
let pinging = false, pingDrag = null, pingForm = null, pingSwallow = 0;
// Where a press is the page's own and not a mark: the panels, the top bar, windows, the toasts, the mark's own bars.
const PING_OFF = '.side, .side-scrim, .topbar, .reviewers, footer, dialog, .toasts, .follow-bar, .ping-hint, .ping-form';
function setPinging(on) {
  if (on) closePingForm();
  pinging = on;
  document.body.classList.toggle('pinging', on);
  $('tool-ping')?.classList.toggle('on', on);
  $('ping-hint')?.remove();
  if (on) document.body.append(el('div', { id: 'ping-hint', class: 'ping-hint', role: 'status' }, icon('mark'), el('span', {}, T.pingHow),
    el('button', { class: 'btn btn-outline btn-sm', type: 'button', onclick: () => setPinging(false) }, T.pingCancel)));
  else if (pingDrag) (pingDrag.box.remove(), (pingDrag = null));
}
function anchorAt(x, y) {
  const col = column();
  let best = null;
  for (const [key, n] of anchors()) {
    const r = n.getBoundingClientRect();
    if (r.top <= y && y < r.bottom && (!best || r.height < best.r.height)) best = { key, r };
  }
  if (!best) for (const [key, n] of anchors()) {
    const r = n.getBoundingClientRect();
    if (r.top <= y && (!best || r.top > best.r.top)) best = { key, r };
  }
  return best ? { anchor: best.key, rx: (x - col.left) / col.width, ry: y - best.r.top } : null;
}
const myPingColor = () => myColor() || colorOf(myName());
// The frame being drawn, in page coordinates, so that scrolling with the wheel while drawing stretches it.
function pingDragRect(d) {
  const x = d.cx + scrollX, y = d.cy + scrollY;
  return { left: Math.min(d.x0, x), top: Math.min(d.y0, y), width: Math.abs(x - d.x0), height: Math.abs(y - d.y0) };
}
function paintPingDrag() {
  const r = pingDragRect(pingDrag);
  Object.assign(pingDrag.box.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
}
const pingTarget = (e) => pinging && !e.target.closest?.(PING_OFF);
document.addEventListener('pointerdown', (e) => {
  if (!pingTarget(e) || e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();
  const box = el('div', { class: 'ping-draft' });
  box.style.setProperty('--c', myPingColor());
  $('cursors').append(box);
  pingDrag = { x0: e.clientX + scrollX, y0: e.clientY + scrollY, cx: e.clientX, cy: e.clientY, box, id: e.pointerId };
  paintPingDrag();
}, true);
addEventListener('pointermove', (e) => {
  if (!pingDrag || e.pointerId !== pingDrag.id) return;
  pingDrag.cx = e.clientX;
  pingDrag.cy = e.clientY;
  paintPingDrag();
}, true);
addEventListener('scroll', () => pingDrag && paintPingDrag(), { passive: true });
// A touch that turns into scrolling is not a mark.
addEventListener('pointercancel', () => pingDrag && (pingDrag.box.remove(), (pingDrag = null)), true);
addEventListener('pointerup', (e) => {
  if (!pingDrag || e.pointerId !== pingDrag.id) return;
  e.stopPropagation();
  const d = pingDrag, r = pingDragRect(d);
  pingDrag = null;
  pingSwallow = Date.now(); // the click that follows this release is the mark's, not the page's
  setPinging(false);
  const point = r.width < 6 && r.height < 6;
  const at = point ? anchorAt(d.x0 - scrollX, d.y0 - scrollY) : anchorAt(r.left - scrollX, r.top - scrollY);
  if (!at) return d.box.remove();
  if (point) {
    d.box.classList.add('point');
    Object.assign(d.box.style, { left: d.x0 + 'px', top: d.y0 + 'px', width: '0px', height: '0px' });
  } else {
    at.rw = r.width / column().width;
    at.rh = r.height;
  }
  openPingForm(at, d.box);
}, true);
// While marking, the page's own clicks do nothing (the wheel still scrolls).
for (const type of ['mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu']) document.addEventListener(type, (e) => {
  const swallow = type === 'click' && Date.now() - pingSwallow < 500 && !e.target.closest?.(PING_OFF);
  if (!pingTarget(e) && !swallow) return;
  if (swallow) pingSwallow = 0;
  e.preventDefault();
  e.stopPropagation();
}, true);
document.addEventListener('keydown', (e) => {
  if (!pinging || e.key !== 'Escape') return;
  e.preventDefault();
  e.stopPropagation();
  setPinging(false);
}, true);

// The words for a mark: a box by the frame, placed by Floating UI so it stays on the screen. It closes only by Send, Cancel or Esc.
function closePingForm() {
  if (!pingForm) return;
  pingForm.stop();
  pingForm.node.remove();
  pingForm.box.remove();
  pingForm = null;
}
function openPingForm(at, box) {
  closePingForm();
  const { computePosition, autoUpdate, offset, flip, shift } = FloatingUIDOM;
  const text = el('textarea', { rows: 3, maxLength: 300, placeholder: T.pingPlaceholder, 'aria-label': T.ping });
  const node = el('form', { class: 'ping-form' }, text, el('div', { class: 'ping-form-row' },
    el('button', { class: 'btn btn-outline btn-sm', type: 'button', onclick: closePingForm }, T.pingCancel),
    el('button', { class: 'btn btn-primary btn-sm', type: 'submit' }, T.pingSend)));
  node.style.setProperty('--c', myPingColor());
  node.onsubmit = async (ev) => {
    ev.preventDefault();
    const body = JSON.stringify({ ...at, text: text.value, name: myName(), color: myColor() || null });
    closePingForm();
    const r = await fetch('ping', { method: 'PUT', headers: { 'X-Bugless-Run': runName }, body }).catch(() => null);
    if (!r || !r.ok) toast('error', T.saveFailed);
  };
  text.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closePingForm(); }
    else if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); node.requestSubmit(); }
  });
  document.body.append(node);
  const place = () => computePosition(box, node, { strategy: 'fixed', placement: 'bottom-start', middleware: [offset(8), flip(), shift({ padding: 8 })] })
    .then(({ x, y }) => Object.assign(node.style, { left: x + 'px', top: y + 'px' }));
  pingForm = { node, box, stop: autoUpdate(box, node, place) };
  text.focus({ preventScroll: true });
}

// Everyone's marks: a frame or a dot with a label, fading after 20 s. "Показать" brings one back, scrolls to it and flashes it.
const pingEls = new Map();
function showPing(m, reveal) {
  let node = pingEls.get(m.id);
  if (!node) {
    const area = m.rw > 0 && m.rh > 0;
    node = el('div', { class: 'ping' + (area ? ' area' : '') }, area ? el('span', { class: 'ping-box' }) : el('i'),
      el('b', {}, m.from + (m.text ? ': ' + m.text : '')));
    node.style.setProperty('--c', m.color || colorOf(m.from));
    node.addEventListener('animationend', () => node.classList.remove('flash'));
    $('cursors').append(node);
    pingEls.set(m.id, node);
  }
  node.ping = m;
  clearTimeout(node.timer);
  node.classList.remove('gone');
  node.timer = setTimeout(() => node.classList.add('gone'), 20000);
  paintPings();
  if (reveal) revealPing(node);
}
function revealPing(node) {
  const m = node.ping;
  // The mark is on a step that is closed here: open that step first.
  const step = m.anchor.startsWith('step-') && m.anchor.slice(5);
  if (!placeOf(m) && step && els[step]) (activate(step, false), paintPings());
  const at = placeOf(m);
  if (!at) return;
  if (narrow()) document.body.classList.remove('chat-open', 'nav-open');
  const h = m.rh > 0 ? m.rh : 0, room = innerHeight - 160;
  scrollTo({ top: Math.max(0, h > room ? at[1] - 100 : at[1] + h / 2 - innerHeight / 2), behavior: 'smooth' });
  node.classList.remove('flash');
  void node.offsetWidth; // restart the animation
  node.classList.add('flash');
}
function paintPings() {
  if (!pingEls.size) return;
  const col = column();
  for (const node of pingEls.values()) {
    const at = placeOf(node.ping);
    node.hidden = !at;
    if (!at) continue;
    node.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px)`;
    if (node.ping.rw > 0) (node.style.setProperty('--w', (node.ping.rw * col.width).toFixed(1) + 'px'), node.style.setProperty('--h', node.ping.rh + 'px'));
  }
}

// "Follow me": the one who explains turns it on; the others are asked, and who agrees scrolls and opens steps along with them
// until they scroll themselves or press "Перестать".
let leading = false, following = null, declined = new Set();
function viewAnchor() {
  const top = document.querySelector('.topbar').getBoundingClientRect().bottom + 8;
  const at = anchorAt(column().left + 10, top);
  return at ? { anchor: at.anchor, dy: at.ry } : null;
}
function setLeading(on) {
  leading = on;
  $('tool-lead')?.classList.toggle('on', on);
  $('tool-lead-text') && ($('tool-lead-text').textContent = on ? T.leadOn : T.lead);
  if (on) toast('success', T.leadStarted, { duration: 3500 });
  sendPresence(true);
}
function follow(p) {
  following = p ? p.id : null;
  const bar = $('follow-bar');
  bar.hidden = !p;
  if (p) bar.querySelector('span').textContent = T.followingWho(p.name);
  if (p) followTick();
}
function followTick() {
  const leaders = people.filter((p) => p.lead);
  for (const p of leaders) if (following !== p.id && !declined.has(p.id) && !p.asked) {
    p.asked = true;
    declined.add(p.id); // asked once
    toast('info', T.leadAsk(p.name), { duration: 15000, icon: 'target', action: { label: T.followBtn, run: () => follow(p) } });
  }
  if (!following) return;
  const p = people.find((x) => x.id === following);
  if (!p || !p.lead) { follow(null); return toast('info', T.followEnded, { duration: 2500 }); }
  if (p.active && els[p.active] && p.active !== activeId) activate(p.active, false);
  if (p.view) {
    const a = anchors().find(([key]) => key === p.view.anchor);
    if (a) {
      const top = document.querySelector('.topbar').getBoundingClientRect().bottom + 8;
      const by = a[1].getBoundingClientRect().top + (p.view.dy || 0) - top;
      if (Math.abs(by) > 2) { followScrolling = Date.now(); scrollBy({ top: by, behavior: 'instant' }); }
    }
  }
}
let followScrolling = 0;
const stopFollowing = () => following && Date.now() - followScrolling > 300 && (follow(null), toast('info', T.followStopped, { duration: 2000 }));
addEventListener('wheel', stopFollowing, { passive: true });
addEventListener('touchmove', stopFollowing, { passive: true });
addEventListener('keydown', (e) => { if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'j', 'k'].includes(e.key)) stopFollowing(); });
addEventListener('scroll', () => leading && sendPresence(), { passive: true });

// The developer is the admin: removes someone from the review (and lets them back). Everyone else is a reviewer.
let bannedList = [];
async function kick(name, on) {
  if (on && !confirm(T.kickConfirm(name))) return;
  const r = await fetch('kick', { method: 'PUT', headers: { 'X-Bugless-Run': runName }, body: JSON.stringify({ name, on, by: myName() }) }).catch(() => null);
  if (!r || !r.ok) return toast('error', T.saveFailed);
  toast('success', on ? T.kicked(name) : T.unkicked(name), { duration: 2500 });
}
function showRemoved() {
  document.body.replaceChildren(el('div', { class: 'removed' }, el('h1', {}, T.removedTitle), el('p', {}, T.removedText)));
}

function setupTools() {
  const tool = (id, label, onclick, extra = '') => el('button', { class: 'tool' + extra, id, type: 'button', onclick }, ...[].concat(label));
  const p = cursorPrefs();
  const cur = tool('tool-cursors', '', () => {
    const now = cursorPrefs();
    // one button, three steps: everyone's cursors → only theirs (mine hidden) → none
    if (now.others && now.mine) localStorage.setItem('bugless:hideMine', '1');
    else if (now.others) localStorage.setItem('bugless:hideCursors', '1');
    else (localStorage.removeItem('bugless:hideCursors'), localStorage.removeItem('bugless:hideMine'));
    paintTools();
    pointer = cursorPrefs().mine ? pointer : { rx: null };
    sendPresence(true);
    paintCursors();
  });
  const box = el('div', { class: 'container tools' },
    cur,
    tool('tool-ping', [icon('mark'), T.ping], () => setPinging(!pinging)),
    tool('tool-lead', el('span', { id: 'tool-lead-text' }, T.lead), () => setLeading(!leading)));
  $('reviewers').append(box);
  document.body.append(el('div', { id: 'follow-bar', class: 'follow-bar', hidden: true }, el('span'), el('button', { class: 'btn btn-outline btn-sm', type: 'button', onclick: () => follow(null) }, T.followStop)));
  paintTools();
  if (!runInfo.guest) fetch('banned', { cache: 'no-store' }).then((r) => r.json()).then((b) => { bannedList = b; paintSides(); }).catch(() => {});
}
function paintTools() {
  const p = cursorPrefs(), b = $('tool-cursors');
  if (!b) return;
  b.textContent = p.others && p.mine ? T.cursorsAll : p.others ? T.cursorsMineHidden : T.cursorsNone;
  b.title = T.cursorsHint;
  b.classList.toggle('on', !(p.others && p.mine));
  $('tool-ping').title = T.pingHint;
  $('tool-lead').title = T.leadHint;
}
