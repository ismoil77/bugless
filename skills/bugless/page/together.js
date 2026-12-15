// Together: colours, hiding cursors, a mark on the page, "follow me", the developer as the admin.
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

// A mark: click the "Метка" button, then the place; a few words go with it. Everyone sees a pulsing dot there for a while,
// and the chat keeps a line that shows it again.
let pinging = false;
function setPinging(on) {
  pinging = on;
  document.body.classList.toggle('pinging', on);
  $('tool-ping')?.classList.toggle('on', on);
  if (on) toast('info', T.pingHow, { duration: 3000, icon: 'target' });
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
document.addEventListener('click', (e) => {
  if (!pinging || e.target.closest('.side, .topbar, dialog, .toasts, .reviewers, .ping-form')) return;
  e.preventDefault();
  e.stopPropagation();
  const at = anchorAt(e.clientX, e.clientY);
  setPinging(false);
  if (!at) return;
  const input = el('input', { type: 'text', maxlength: 300, placeholder: T.pingPlaceholder });
  const form = el('form', { class: 'ping-form', style: `left:${e.clientX + scrollX}px;top:${e.clientY + scrollY}px` }, input,
    el('button', { class: 'btn btn-primary btn-sm', type: 'submit' }, T.pingSend));
  const close = () => form.remove();
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    close();
    const r = await fetch('ping', { method: 'PUT', headers: { 'X-Bugless-Run': runName }, body: JSON.stringify({ ...at, text: input.value, name: myName(), color: myColor() || null }) }).catch(() => null);
    if (!r || !r.ok) toast('error', T.saveFailed);
  };
  input.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') (ev.stopPropagation(), close()); });
  input.addEventListener('blur', () => setTimeout(() => form.isConnected && !form.contains(document.activeElement) && close(), 150));
  document.body.append(form);
  input.focus();
}, true);
const pingEls = new Map();
function showPing(m, scroll) {
  let node = pingEls.get(m.id);
  if (!node) {
    node = el('div', { class: 'ping' }, el('i'), el('b', {}, m.from + (m.text ? ': ' + m.text : '')));
    node.style.setProperty('--c', m.color || colorOf(m.from));
    $('cursors').append(node);
    pingEls.set(m.id, node);
  }
  node.ping = m;
  clearTimeout(node.timer);
  node.classList.remove('gone');
  node.timer = setTimeout(() => node.classList.add('gone'), 20000);
  paintPings();
  if (scroll) {
    const at = placeOf(m);
    if (at) scrollTo({ top: at[1] - innerHeight / 2, behavior: 'smooth' });
  }
}
function paintPings() {
  for (const node of pingEls.values()) {
    const at = placeOf(node.ping);
    node.hidden = !at;
    if (at) node.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px)`;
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
  const tool = (id, label, onclick, extra = '') => el('button', { class: 'tool' + extra, id, type: 'button', onclick }, label);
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
    tool('tool-ping', T.ping, () => setPinging(!pinging)),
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
