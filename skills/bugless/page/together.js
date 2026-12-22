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
// No colour yet (a first visit, a new browser): one from the palette chosen by the name, so the same person
// gets the same colour each time instead of one that changes from visit to visit.
function keepColorFree() {
  const taken = takenColors();
  if (myColor() && !taken.has(myColor())) return;
  let h = 7; for (const c of String(myName()).toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const bright = PALETTE.slice(0, -1); // the grey last one looks like "away": only when all others are taken
  const order = [...bright.map((_, i) => bright[(h + i) % bright.length]), PALETTE.at(-1)];
  const free = order.find((c) => !taken.has(c));
  if (free) localStorage.setItem('bugless:color', free);
}

// Cursors: hide the others', or stop showing mine. Each person decides for themselves.
const cursorPrefs = () => ({ others: localStorage.getItem('bugless:hideCursors') !== '1', mine: localStorage.getItem('bugless:hideMine') !== '1' });

// A mark, like a comment in Figma: press "Метка", then drag a frame around an area or click a point, and write a few words.
// Everyone sees the frame (or a pulsing dot) in the author's colour for a while; the chat keeps a line that brings it back.
let pinging = false, pingDrag = null, pingForm = null, pingSwallow = 0;
// Where a press is the page's own and not a mark: the panels, the top bar, windows, the toasts, the mark's own bars.
const PING_OFF = '.side, .side-scrim, .topbar, footer, dialog, .toasts, .follow-chip, .ping-hint, .ping-form, .ping-pin, .ping-card, .ping > i';
function setPinging(on) {
  if (on) closePingForm();
  pinging = on;
  document.body.classList.toggle('pinging', on);
  $('tool-ping')?.classList.toggle('on', on);
  $('ping-hint')?.remove();
  if (on) document.body.append(el('div', { id: 'ping-hint', class: 'ping-hint', role: 'status' }, icon('mark'), el('span', {}, T.pingHow),
    el('button', { class: 'btn btn-outline btn-sm', type: 'button', onclick: () => setPinging(false) }, T.pingCancel)));
  else if (pingDrag) (pingDrag.box.remove(), (pingDrag = null), shareDraft(null));
}
function anchorAt(x, y) {
  const col = column();
  let best = null;
  for (const [key, n] of anchors()) {
    const r = n.getBoundingClientRect();
    if (r.top <= y && y < r.bottom && (!best || r.height < best.r.height)) best = { key, r };
  }
  // In a gap between blocks: the nearest block above. Never the sticky top bar: it stays on the screen, so a place
  // measured from it would follow the screen, not the page (the follower froze, then jumped).
  if (!best) for (const [key, n] of anchors()) {
    if (key === 'top') continue;
    const r = n.getBoundingClientRect();
    if (r.top <= y && (!best || r.bottom > best.r.bottom || (r.bottom === best.r.bottom && r.top > best.r.top))) best = { key, r };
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
  shareDraft();
}, true);
// The frame I draw goes to the others while I draw it and while I write, so they see it at once, as in Figma.
function shareDraft(at) {
  if (at === undefined && pingDrag) {
    const r = pingDragRect(pingDrag);
    at = anchorAt(r.left - scrollX, r.top - scrollY);
    if (at) (at.rw = r.width / column().width, (at.rh = r.height));
  }
  pingDraft = at || null;
  sendPresence(true);
}
addEventListener('scroll', () => pingDrag && paintPingDrag(), { passive: true });
// A touch that turns into scrolling is not a mark.
addEventListener('pointercancel', () => pingDrag && (pingDrag.box.remove(), (pingDrag = null), shareDraft(null)), true);
addEventListener('pointerup', (e) => {
  if (!pingDrag || e.pointerId !== pingDrag.id) return;
  e.stopPropagation();
  const d = pingDrag, r = pingDragRect(d);
  pingDrag = null;
  pingSwallow = Date.now(); // the click that follows this release is the mark's, not the page's
  setPinging(false);
  const point = r.width < 6 && r.height < 6;
  const at = point ? anchorAt(d.x0 - scrollX, d.y0 - scrollY) : anchorAt(r.left - scrollX, r.top - scrollY);
  if (!at) return (d.box.remove(), shareDraft(null));
  if (point) {
    d.box.classList.add('point');
    Object.assign(d.box.style, { left: d.x0 + 'px', top: d.y0 + 'px', width: '0px', height: '0px' });
  } else {
    at.rw = r.width / column().width;
    at.rh = r.height;
  }
  shareDraft(at);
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
  shareDraft(null);
}
function openPingForm(at, box) {
  closePingForm();
  const { computePosition, autoUpdate, offset, flip, shift } = FloatingUIDOM;
  const text = el('textarea', { rows: 3, maxLength: 300, placeholder: T.pingPlaceholderAt, 'aria-label': T.ping });
  attachSuggest(text, { people: true, refs: true, placement: 'bottom-start' });
  const node = el('form', { class: 'ping-form' }, text, el('div', { class: 'ping-form-row' },
    el('button', { class: 'btn btn-outline btn-sm', type: 'button', onclick: closePingForm }, T.pingCancel),
    el('button', { class: 'btn btn-primary btn-sm', type: 'submit' }, T.pingSend)));
  node.style.setProperty('--c', myPingColor());
  node.onsubmit = async (ev) => {
    ev.preventDefault();
    // @Name in the words calls that person: the server keeps them on the mark, their page shows it like a mention.
    const known = [...new Set([...people.map((p) => p.name), ...reviewsList.map((r) => r.name)].filter(Boolean))];
    const to = known.filter((n) => !isMe(n) && mentions(text.value, n));
    const body = JSON.stringify({ ...at, text: text.value, name: myName(), color: myColor() || null, ...(to.length ? { to } : {}) });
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
// Marks stay, like comments in Figma: a pin with the author's letter at the frame's corner (or at the point), the frame faint
// until the pin is hovered or open. A click on the pin opens the comment; "Выполнено" (the author or the developer) closes it
// for everyone. The top bar's button hides all marks at once.
const pingEls = new Map();
let marksDone = {}, openCard = null;
const marksHidden = () => localStorage.getItem('bugless:hideMarks') === '1';
const canClose = (m) => !runInfo.guest || isMe(m.from);
function showPing(m, reveal) {
  let node = pingEls.get(m.id);
  if (!node) {
    const area = (m.rw > 0 && m.rh > 0) || m.whole;
    const pin = el('button', { class: 'ping-pin', type: 'button', 'aria-label': T.evPing(m.from, m.text), 'data-tip': (m.claude ? T.claudeName : m.from) + (m.text ? ': ' + m.text : ''),
      onclick: (e) => { e.stopPropagation(); toggleCard(node); } }, el('span', { class: 'avatar-l' }, m.claude ? 'C' : initials(m.from)));
    // A point mark's dot opens the comment too: before, a click on it went through to the page under it (a button,
    // a text box) and the page jumped. Neither the dot nor the pin takes the focus, so nothing scrolls on a click.
    const dot = area ? el('span', { class: 'ping-box' }) : el('i', { onclick: (e) => { e.stopPropagation(); toggleCard(node); } });
    node = el('div', { class: 'ping' + (area ? ' area' : '') + (m.whole ? ' whole' : '') + (m.claude ? ' claude' : '') }, dot, pin);
    for (const n of [pin, area ? null : dot]) n && n.addEventListener('mousedown', (e) => e.preventDefault());
    node.style.setProperty('--c', m.claude ? 'var(--accent)' : colorOf(m.from));
    if (!m.claude) node.dataset.who = m.from;
    node.addEventListener('animationend', () => node.classList.remove('flash'));
    $('cursors').append(node);
    pingEls.set(m.id, node);
  }
  node.ping = m;
  paintPings();
  if (reveal) (node.forced = true, revealPing(node), setTimeout(() => toggleCard(node, true), 450));
}
function setMarksDone(map) {
  const before = marksDone;
  marksDone = map || {};
  for (const [id, node] of pingEls) if (marksDone[id] && !before[id]) (node.forced = false, openCard && openCard.node === node && closeCard());
  for (const n of document.querySelectorAll('.ping-ev')) n.classList.toggle('done', !!marksDone[n.dataset.id]);
  paintPings();
  if (openCard) paintCard();
}
async function markDone(m, on) {
  const r = await fetch('mark-done', { method: 'PUT', headers: { 'X-Bugless-Run': runName }, body: JSON.stringify({ id: m.id, on, name: myName() }) }).catch(() => null);
  if (!r || !r.ok) return toast('error', r && r.status === 403 ? T.markOnlyAuthor : T.saveFailed);
  if (on) toast('success', T.markClosed, { duration: 2500, action: { label: T.markReopen, run: () => markDone(m, false) } });
}
// The comment: who, when, the words, and what can be done with it. Placed by Floating UI next to the pin.
function toggleCard(node, open) {
  if (openCard && openCard.node === node && !open) return closeCard();
  closeCard();
  const card = el('div', { class: 'ping-card', role: 'dialog' });
  document.body.append(card);
  const { computePosition, autoUpdate, offset, flip, shift } = FloatingUIDOM;
  const pin = node.querySelector('.ping-pin');
  // the card goes away with its pin under the top bar instead of floating over it
  const place = () => computePosition(pin, card, { strategy: 'fixed', placement: 'right-start', middleware: [offset(10), flip(), shift({ padding: 8 })] })
    .then(({ x, y }) => Object.assign(card.style, { left: x + 'px', top: y + 'px',
      visibility: pin.getBoundingClientRect().top < document.querySelector('.topbar').getBoundingClientRect().bottom ? 'hidden' : '' }));
  openCard = { node, card, stop: autoUpdate(pin, card, place) };
  node.classList.add('open');
  paintCard();
}
function paintCard() {
  const { node, card } = openCard, m = node.ping, done = marksDone[m.id];
  const who = m.claude ? T.claudeName : m.from;
  card.style.setProperty('--c', m.claude ? 'var(--accent)' : colorOf(m.from));
  card.replaceChildren(...[
    el('div', { class: 'ping-card-head' }, avatar(m.claude ? 'Claude' : m.from, 'sm'), el('b', {}, who), el('time', {}, timeOf(m.at)),
      el('button', { class: 'ping-card-x', type: 'button', 'aria-label': T.close, onclick: closeCard }, icon('x'))),
    el('div', { class: 'ping-card-text' }, ...(m.text ? chatText(m.text) : [el('span', { class: 'muted' }, T.markNoText)])),
    done ? el('p', { class: 'ping-card-done' }, icon('check'), T.markDoneBy(done.by)) : null,
    canClose(m) ? el('div', { class: 'ping-card-actions' },
      done ? el('button', { class: 'btn btn-outline btn-sm', type: 'button', onclick: () => markDone(m, false) }, icon('undo'), T.markReopen)
        : el('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => (markDone(m, true), closeCard()) }, icon('check'), T.markDone))
      : el('p', { class: 'ping-card-note' }, T.markOnlyAuthor)].filter(Boolean));
}
function closeCard() {
  if (!openCard) return;
  openCard.stop();
  openCard.card.remove();
  openCard.node.classList.remove('open');
  openCard.node.forced = false;
  openCard = null;
  paintPings();
}
document.addEventListener('pointerdown', (e) => openCard && !e.target.closest('.ping-card, .ping-pin, .ping > i') && closeCard());
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openCard) (e.stopPropagation(), closeCard()); }, true);
function setMarksHidden(on) {
  localStorage.setItem('bugless:hideMarks', on ? '1' : '0');
  document.body.classList.toggle('marks-hidden', on);
  if (on) closeCard();
  paintTools();
}
function revealPing(node) {
  const m = node.ping;
  // The mark is on a step that is closed here: open that step first.
  const step = m.anchor.startsWith('step-') && m.anchor.slice(5);
  // A frame around a whole step (Claude's) needs the step open to show what it is about.
  if ((!placeOf(m) || (m.whole && activeId !== step)) && step && els[step]) (activate(step, false), paintPings());
  const box = m.whole && wholeBox(m);
  const at = box ? [box.x, box.y] : placeOf(m);
  if (!at) return;
  if (narrow()) document.body.classList.remove('chat-open', 'nav-open');
  const h = box ? box.h : m.rh > 0 ? m.rh : 0, room = innerHeight - 160;
  scrollTo({ top: Math.max(0, h > room ? at[1] - 100 : at[1] + h / 2 - innerHeight / 2), behavior: 'smooth' });
  node.classList.remove('flash');
  void node.offsetWidth; // restart the animation
  node.classList.add('flash');
}
function paintPings() {
  if (!pingEls.size) return;
  const col = column();
  for (const node of pingEls.values()) {
    const box = node.ping.whole && wholeBox(node.ping);
    const at = box ? [box.x, box.y] : placeOf(node.ping);
    node.hidden = !at || (!!marksDone[node.ping.id] && !node.forced);
    node.classList.toggle('forced', !!node.forced);
    if (!at) continue;
    node.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px)`;
    if (box) (node.style.setProperty('--w', box.w.toFixed(1) + 'px'), node.style.setProperty('--h', box.h.toFixed(1) + 'px'));
    else if (node.ping.rw > 0) (node.style.setProperty('--w', (node.ping.rw * col.width).toFixed(1) + 'px'), node.style.setProperty('--h', node.ping.rh + 'px'));
  }
}

// A frame around a whole block (whole: true, Claude's marks): the block as it is on this screen, open or closed, or a part
// of the step (part: do, expect, comment) when it is visible here.
const MARK_PART = { do: '.row', expect: '.expect', comment: 'textarea' };
function wholeBox(m) {
  const a = anchors().find(([key]) => key === m.anchor);
  if (!a) return null;
  const sub = MARK_PART[m.part] && a[1].querySelector(MARK_PART[m.part]);
  const r = (sub && sub.offsetParent !== null ? sub : a[1]).getBoundingClientRect();
  return { x: r.left + scrollX - 4, y: r.top + scrollY - 4, w: r.width + 8, h: r.height + 8 };
}

// Someone is drawing a frame or writing about it: a dashed frame in their colour, "Salam выделяет…".
const draftEls = new Map();
function paintDrafts() {
  const seen = new Set(), col = column();
  for (const p of people) {
    const d = p.draft;
    const at = d && placeOf(d);
    if (!at) continue;
    seen.add(p.id);
    let node = draftEls.get(p.id);
    const area = d.rw > 0 && d.rh > 0;
    if (!node || node.area !== area) {
      node?.remove();
      node = el('div', { class: 'ping draft' + (area ? ' area' : '') }, area ? el('span', { class: 'ping-box' }) : el('i'), el('b'));
      node.area = area;
      $('cursors').append(node);
      draftEls.set(p.id, node);
    }
    node.style.setProperty('--c', p.color || colorOf(p.name));
    node.querySelector('b').textContent = T.pingDrafting(p.name);
    node.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px)`;
    if (area) (node.style.setProperty('--w', (d.rw * col.width).toFixed(1) + 'px'), node.style.setProperty('--h', d.rh + 'px'));
  }
  for (const [id, node] of draftEls) if (!seen.has(id)) (node.remove(), draftEls.delete(id));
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
  paintTools();
  if (on) toast('success', T.leadStarted, { duration: 3500 });
  sendPresence(true);
}
function follow(p) {
  following = p ? p.id : null;
  if (p) (dismissToast('lead-' + p.id), dismissToast('follow-paused')); // the invitation is answered
  const bar = $('follow-bar');
  bar.hidden = !p;
  if (p) {
    bar.querySelector('span').textContent = T.followingShort(p.name);
    bar.querySelector('i').style.background = p.color || colorOf(p.name);
    bar.dataset.tip = T.followingWho(p.name);
  }
  if (p) followTick();
}
function followTick() {
  const leaders = people.filter((p) => p.lead);
  // Someone who stopped leading is asked again the next time they lead.
  // (only when they are seen not leading: missing from one update is not the end of a tour)
  for (const id of declined) if (people.some((p) => p.id === id && !p.lead)) declined.delete(id);
  for (const p of leaders) if (following !== p.id && !declined.has(p.id)) {
    declined.add(p.id); // asked once per showing
    toast('info', T.leadAsk(p.name), { id: 'lead-' + p.id, person: p.name, description: T.leadAskDesc, duration: 15000, action: { label: T.followBtn, run: () => follow(p) }, cancel: { label: T.notNow } });
  }
  if (!following) return;
  const p = people.find((x) => x.id === following);
  if (!p || !p.lead) { follow(null); return toast('info', T.followEnded, { duration: 2500 }); }
  if (p.active && els[p.active] && p.active !== activeId) activate(p.active, false);
  if (p.view) {
    const a = anchors().find(([key]) => key === p.view.anchor);
    if (a) {
      const top = document.querySelector('.topbar').getBoundingClientRect().bottom + 8;
      const target = a[1].getBoundingClientRect().top + scrollY + (p.view.dy || 0) - top;
      if (Math.abs(target - scrollY) > 2) glideScroll(target);
    }
  }
}
let followScrolling = 0;
// The leader's place comes ~15 times a second; jumping to each one looked like dots. Each frame the page covers a share
// of the way to the latest place (the same easing as the cursors), so it rolls smoothly and keeps up.
let scrollGoal = null, scrollFrame = 0, scrollLast = 0;
function glideScroll(target) {
  scrollGoal = Math.max(0, Math.min(target, document.documentElement.scrollHeight - innerHeight));
  if (!scrollFrame) scrollFrame = requestAnimationFrame(scrollStep);
}
function scrollStep(now) {
  const k = 1 - Math.exp(-Math.min(now - (scrollLast || now - 16), 100) / EASE_MS);
  scrollLast = now;
  const d = scrollGoal - scrollY;
  if (!following || scrollGoal === null || Math.abs(d) < 1) { scrollFrame = 0; scrollLast = 0; if (following && scrollGoal !== null) scrollTo({ top: scrollGoal, behavior: 'instant' }); return; }
  followScrolling = Date.now();
  scrollTo({ top: scrollY + (Math.abs(d * k) < 1 ? Math.sign(d) : d * k), behavior: 'instant' });
  scrollFrame = requestAnimationFrame(scrollStep);
}
// Scrolling yourself pauses following; the toast and the leader's avatar in the top bar bring you back.
function stopFollowing() {
  if (!following) return; // wheel, touch and keys only ever come from the person, never from the follow scrolling
  const p = people.find((x) => x.id === following);
  follow(null);
  cancelAnimationFrame(scrollFrame); scrollFrame = 0; scrollLast = 0; scrollGoal = null;
  if (p) toast('info', p.name, { id: 'follow-paused', person: p.name, description: T.followPaused, duration: 10000, action: { label: T.followBack, run: () => followAgain(p.id) } });
}
function followAgain(id) {
  const p = people.find((x) => x.id === id && x.lead);
  if (!p) return toast('info', T.followEnded, { duration: 2500 });
  dismissToast('follow-paused');
  follow(p);
}
const typing = (e) => e.target.closest?.('input, textarea, [contenteditable="true"], select');
addEventListener('wheel', stopFollowing, { passive: true });
addEventListener('touchmove', stopFollowing, { passive: true });
addEventListener('keydown', (e) => { if (!typing(e) && (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key) || ['j', 'k'].includes(latinKey(e)))) stopFollowing(); });
addEventListener('scroll', () => leading && sendPresence(), { passive: true });

// The developer is the admin: removes someone from the review (and lets them back). Everyone else is a reviewer.
let bannedList = [];
async function kick(name, on) {
  if (on && !confirm(T.kickConfirm(name))) return;
  const r = await fetch('kick', { method: 'PUT', headers: { 'X-Bugless-Run': runName }, body: JSON.stringify({ name, on, by: myName() }) }).catch(() => null);
  if (!r || !r.ok) return toast('error', T.saveFailed);
  toast('success', on ? T.kicked(name) : T.unkicked(name), { duration: 2500 });
}
let removedHere = false;
// The developer finished the run: results are saved, the page has nothing left to talk to.
function showEnded() {
  removedHere = true;
  live = false;
  document.body.replaceChildren(el('div', { class: 'removed' }, el('h1', {}, T.endedTitle), el('p', {}, T.endedText)));
}
function showRemoved() {
  removedHere = true; // the page's timers and live updates stop touching the old page
  live = false;
  document.body.replaceChildren(el('div', { class: 'removed' }, el('h1', {}, T.removedTitle), el('p', {}, T.removedText)));
}

// The three tools live in the top bar, so they are at hand anywhere on the page: icons, with a hint on hover.
function setupTools() {
  const tool = (id, name, onclick) => el('button', { class: 'top-tool', id, type: 'button', onclick }, icon(name));
  const cur = tool('tool-cursors', 'cursor', () => {
    const now = cursorPrefs();
    // one button, three steps: everyone's cursors → only theirs (mine hidden) → none
    if (now.others && now.mine) localStorage.setItem('bugless:hideMine', '1');
    else if (now.others) localStorage.setItem('bugless:hideCursors', '1');
    else (localStorage.removeItem('bugless:hideCursors'), localStorage.removeItem('bugless:hideMine'));
    paintTools();
    pointer = cursorPrefs().mine ? pointer : { rx: null };
    sendPresence(true);
    paintCursors();
    toast('info', $('tool-cursors').getAttribute('aria-label'), { duration: 1800, icon: 'cursor' });
  });
  $('top-tools').append(cur,
    tool('tool-ping', 'mark', () => setPinging(!pinging)),
    tool('tool-marks', 'marks', () => setMarksHidden(!marksHidden())),
    tool('tool-lead', 'lead', () => setLeading(!leading)));
  // Following someone: a small chip next to the tools, with their colour and a cross to stop.
  $('top-tools').after(el('div', { id: 'follow-bar', class: 'follow-chip', hidden: true, role: 'status' }, el('i'), el('span'),
    el('button', { type: 'button', 'aria-label': T.followStop, 'data-tip': T.followStop, onclick: () => follow(null) }, icon('x'))));
  paintTools();
  if (!runInfo.guest) fetch('banned', { cache: 'no-store' }).then((r) => r.json()).then((b) => { bannedList = b; paintSides(); }).catch(() => {});
}
function setTip(b, label, hint) {
  b.setAttribute('aria-label', label);
  b.dataset.tip = hint ? label + '. ' + hint : label;
  b.removeAttribute('title');
}
function paintTools() {
  const p = cursorPrefs(), b = $('tool-cursors');
  if (!b) return;
  const state = p.others && p.mine ? 'all' : p.others ? 'mine' : 'none';
  b.replaceChildren(icon(state === 'all' ? 'cursor' : state === 'mine' ? 'cursor-mine' : 'cursor-off'));
  setTip(b, state === 'all' ? T.cursorsAll : state === 'mine' ? T.cursorsMineHidden : T.cursorsNone, T.cursorsHint);
  b.classList.toggle('on', state !== 'all');
  setTip($('tool-ping'), T.ping, T.pingHint);
  const mh = marksHidden(), mb = $('tool-marks');
  mb.replaceChildren(icon(mh ? 'marks-off' : 'marks'));
  mb.classList.toggle('on', mh);
  setTip(mb, mh ? T.marksShow : T.marksHide, T.marksHint);
  document.body.classList.toggle('marks-hidden', mh);
  setTip($('tool-lead'), leading ? T.leadOn : T.lead, T.leadHint);
}
