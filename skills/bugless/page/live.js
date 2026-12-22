// Live: who else has the page open, their cursors and marks, who checks what (/events).
// Loaded by page.html as a classic script: it shares the global scope with the other page/*.js, in the order listed there.
'use strict';

// --- Live: who else has this page open, where their cursor is, what they marked. One event stream (/events).
const TAB = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
let people = [], reviewsList = [], claudeNow = 'off', live = false;
const myName = () => (runInfo.guest ? reviewer : localStorage.getItem('bugless:me') || runInfo.me || '');
const hashColor = (name) => { let h = 7; for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `hsl(${h % 360} 72% 42%)`; };
// The colour a person picked (sent with their presence), else one made from the name.
// A person's colour: the one they picked (remembered here once seen, so it stays when they leave), else one made from the name.
const seenColors = (() => { try { return JSON.parse(localStorage.getItem('bugless:colors') || '{}'); } catch { return {}; } })();
function rememberColors() {
  let changed = false;
  for (const p of people) if (p.color && seenColors[String(p.name).toLowerCase()] !== p.color) (seenColors[String(p.name).toLowerCase()] = p.color, (changed = true));
  if (changed) localStorage.setItem('bugless:colors', JSON.stringify(seenColors));
}
const colorOf = (name) => String(name).toLowerCase() === 'claude' ? 'var(--accent)' : (isMe(name) && myColor())
  || people.find((p) => p.color && String(p.name).toLowerCase() === String(name).toLowerCase())?.color || seenColors[String(name).toLowerCase()] || hashColor(name);
// One avatar everywhere (top bar, people, chat, steps, marks, menus): the person's colour, one letter in the middle, three sizes.
function avatar(name, size = 'sm', { tag = 'span', cls = '', ...props } = {}) {
  const claude = String(name).toLowerCase() === 'claude';
  return el(tag, { class: `avatar avatar-${size}${claude ? ' claude' : ''}${cls ? ' ' + cls : ''}`, style: `--c:${colorOf(name)}`, 'data-who': String(name), ...props }, el('span', { class: 'avatar-l' }, claude ? 'C' : initials(name)));
}
// Avatars drawn before someone's colour was known (chat history, marks) take it once presence brings it.
function recolorAvatars() {
  for (const a of document.querySelectorAll('.avatar[data-who], .ping[data-who]')) a.style.setProperty('--c', colorOf(a.dataset.who));
}
// The first letter as a person sees it: an emoji or an accented letter is one piece, not half of one.
const initials = (n) => { const t = String(n).trim(); const g = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter().segment(t)[Symbol.iterator]().next().value?.segment : [...t][0]; return (g || '?').toUpperCase(); };

// The server sends each change once. After a break in the connection the page asks for the state itself.
async function catchUp() {
  const get = async (p) => (await fetch(p, { cache: 'no-store' })).json();
  loadReviews();
  refreshAsks();
  get('assign').then((a) => { assignMap = a; paintTakes(); paintSides(); }).catch(() => {});
  get('marks').then(setMarksDone).catch(() => {});
  get(chatUrl()).then((list) => { for (const m of list) addFeed(m, true); }).catch(() => {}); // the ones already shown are skipped
}
let pageVersionSeen = '', liveES = null;
// The stream carries my name: direct messages are filtered by it, so a rename opens it again.
function openEvents() {
  if (liveES) liveES.close();
  const es = liveES = new EventSource('events?id=' + TAB + '&name=' + encodeURIComponent(myName()));
  es.addEventListener('marks', (e) => setMarksDone(JSON.parse(e.data)));
  es.addEventListener('removed', () => (es.close(), showRemoved()));
  es.addEventListener('ended', () => (es.close(), showEnded())); // the developer finished: the server is going away
  // The server came back with a newer page: reload, results and drafts are kept on the server and in this browser.
  es.addEventListener('version', (e) => {
    const v = JSON.parse(e.data);
    if (pageVersionSeen && v !== pageVersionSeen) return location.reload();
    pageVersionSeen = v;
  });
  es.addEventListener('banned', (e) => { bannedList = JSON.parse(e.data); paintSides(); });
  es.addEventListener('chat', (e) => addFeed(JSON.parse(e.data), true));
  es.addEventListener('assign', (e) => { assignMap = JSON.parse(e.data); paintTakes(); paintSides(); });
  let opened = false;
  es.onopen = () => {
    live = true;
    sendPresence(true);
    if (opened) catchUp(); // back after a break: the stream does not repeat what was sent meanwhile
    opened = true;
  };
  es.onerror = () => { live = false; };
  es.addEventListener('presence', (e) => { people = JSON.parse(e.data).filter((p) => p.id !== TAB); rememberColors(); keepColorFree(); paintPeople(); recolorAvatars(); followTick(); });
  es.addEventListener('reviews', (e) => { reviewsList = JSON.parse(e.data); paintPeople(); });
  es.addEventListener('asks', () => refreshAsks());
  es.addEventListener('status', (e) => {
    const s = JSON.parse(e.data);
    claudeFromSession = s.claudeSession || '';
    setClaude(s.claude);
    if (s.shared !== runInfo.shared) (runInfo.shared = s.shared, loadReviews());
  });
}
function connectLive() {
  openEvents();
  addEventListener('resize', paintCursors);
  matchMedia('(max-width: 64rem)').addEventListener('change', paintPeople);
  setInterval(paintCursors, 1000); // steps open and close under the cursors
  setInterval(() => removedHere || sendPresence(true), 10000);
}

async function loadReviews() {
  try { reviewsList = await (await fetch('reviews', { cache: 'no-store' })).json(); } catch {}
  paintPeople();
}

// Where my cursor is, relative to the step under it: everyone's steps open differently, so page coordinates would not match.
let pointer = {}, lastSent = 0, sendTimer = null;
let pingDraft = null; // the frame I am drawing or writing about (together.js): the others see it live
// A cursor is sent as "which block of the page, and where in it", not as page pixels: windows differ in width, and
// steps open differently for each person, so the same pixel is a different thing on another screen (the way Cord and
// Liveblocks do it for documents). Across: a share of the content column, so a pointer on the empty margin stays on that
// margin at the same distance from the content. Down: pixels from the top of the block under the pointer.
function anchors() {
  const list = [['top', document.querySelector('.topbar')], ['head', document.querySelector('.page-head-wrap')], ['prep', $('prepared')]];
  scenarios.forEach((sc, i) => list.push(['sc' + i, sc.root.querySelector('.scenario-head')]));
  for (const id of order) list.push(['step-' + id, els[id].root]);
  document.querySelectorAll('.general').forEach((g, i) => list.push(['gen' + i, g]));
  return list.filter(([, n]) => n && n.offsetParent !== null || (n && getComputedStyle(n).position === 'sticky'));
}
const column = () => $('main').getBoundingClientRect();
// Cursors use finer blocks than marks: a step's title row and each part of its open body (the expected result, the
// status buttons, the comment box...), which are the same things on every screen. The pointer is sent as a share of
// that block's width and height, so text that wraps differently in a narrower window still lines up; between blocks,
// as pixels below the block above. If my block is hidden on the other screen (a step open for me, closed for them),
// the cursor waits on that step's title row instead of jumping somewhere else.
function cursorAnchors() {
  const list = anchors();
  for (const id of order) {
    const root = els[id].root;
    list.push(['row-' + id, root.querySelector(':scope > .row')]);
    const body = root.querySelector(':scope > .body');
    if (body && body.offsetParent !== null) [...body.children].forEach((n, k) => list.push(['b-' + id + '-' + k, n]));
  }
  return list.filter(([, n]) => n && n.offsetParent !== null);
}
function cursorAt(x, y) {
  let best = null, above = null;
  for (const [key, n] of cursorAnchors()) {
    const r = n.getBoundingClientRect();
    if (!r.height) continue;
    if (r.top <= y && y < r.bottom && (!best || r.height < best.r.height)) best = { key, r, node: n };
    if (r.bottom <= y && (!above || r.bottom > above.r.bottom || (r.bottom === above.r.bottom && r.height < above.r.height))) above = { key, r };
  }
  const fb = (key) => { const m = /^(?:b-)(.+)-\d+$/.exec(key); return m ? 'row-' + m[1] : null; };
  if (best) {
    const at = { anchor: best.key, rx: (x - best.r.left) / best.r.width, ry: (y - best.r.top) / best.r.height, gy: null, fb: fb(best.key) };
    // Finer still: the button, box or line under the pointer, found by its place in the block (the same on every
    // screen). On a phone the status buttons wrap into two rows, so a share of the block pointed at the wrong one.
    const leaf = leafAt(x, y, best.node);
    if (leaf) {
      const r = leaf.el.getBoundingClientRect();
      return { ...at, anchor: best.key + '__' + leaf.path.join('_'), rx: (x - r.left) / r.width, ry: (y - r.top) / r.height, fb: best.key, fx: at.rx, fy: at.ry, fb2: at.fb };
    }
    return at;
  }
  if (above) return { anchor: above.key, rx: (x - above.r.left) / above.r.width, ry: null, gy: y - above.r.bottom, fb: fb(above.key) };
  return null;
}
const LEAF = 'button, a, textarea, input, select, label, img, video, code, kbd, li, p, h1, h2, h3, pre, .do-line, .expect, .pill';
function leafAt(x, y, block) {
  const hit = document.elementsFromPoint(x, y).find((n) => !n.closest('.cursors'));
  const leaf = hit && block.contains(hit) && hit !== block ? hit.closest(LEAF) : null;
  if (!leaf || !block.contains(leaf) || leaf === block) return null;
  const path = [];
  for (let n = leaf; n !== block; n = n.parentElement) path.unshift([...n.parentElement.children].indexOf(n));
  return path.length <= 12 ? { el: leaf, path } : null;
}
function leafOf(block, path) {
  let n = block;
  for (const i of path) if (!(n = n.children[i])) return null;
  return n.offsetParent !== null ? n : null;
}
let lastClient = null;
function trackPointer(x, y, target) {
  // Over the side panels, the top bar or a window the pointer is not on the checklist: the others see no cursor then.
  if (target?.closest?.('.side, .topbar, dialog, .toasts, .side-scrim')) {
    if (pointer.rx !== null) (pointer = { rx: null }), sendPresence();
    return;
  }
  if (!cursorPrefs().mine) return; // "my cursor: hidden"
  pointer = cursorAt(x, y) || { rx: null };
  sendPresence();
}
document.addEventListener('pointermove', (e) => { lastClient = [e.clientX, e.clientY]; trackPointer(e.clientX, e.clientY, e.target); }, { passive: true });
// Scrolling with the wheel moves the page under a still mouse: the others must see the cursor move over the page too.
addEventListener('scroll', () => {
  paintCursors(); // the sticky top bar moves with the screen
  if (lastClient && pointer.rx !== null) trackPointer(lastClient[0], lastClient[1], document.elementFromPoint(lastClient[0], lastClient[1]));
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { lastClient = null; pointer = { rx: null }; sendPresence(); });

function sendPresence(force) {
  if (removedHere) return;
  if (!live || !runName || (!force && !people.length && !runInfo.shared)) return; // alone: nobody to show it to
  const wait = 70 - (Date.now() - lastSent);
  if (wait > 0) return sendTimer || (sendTimer = setTimeout(() => { sendTimer = null; sendPresence(true); }, wait));
  lastSent = Date.now();
  fetch('presence', { method: 'PUT', keepalive: true, headers: { 'X-Bugless-Run': runName },
    body: JSON.stringify({ id: TAB, name: myName(), active: activeId || null, ...pointer, color: myColor() || null, lead: leading, view: leading ? viewAnchor() : null, draft: pingDraft }) }).catch(() => {});
}

function placeOf(p) {
  if (p.rx === null || p.rx === undefined || !p.anchor) return null;
  const a = anchors().find(([key]) => key === p.anchor);
  if (!a) return null; // that block is hidden here (one-step mode): no cursor rather than a wrong one
  const r = a[1].getBoundingClientRect(), col = column();
  return [col.left + scrollX + p.rx * col.width, r.top + scrollY + Math.max(0, Math.min(p.ry, r.height - 4))];
}

function cursorPlace(p) {
  if (p.rx === null || p.rx === undefined || !p.anchor) return null;
  const list = cursorAnchors();
  const [blockKey, pathPart] = p.anchor.split('__');
  if (pathPart !== undefined) {
    const b = list.find(([key]) => key === blockKey);
    const leaf = b && leafOf(b[1], pathPart.split('_').map(Number));
    if (leaf) { const r = leaf.getBoundingClientRect(); return [r.left + scrollX + p.rx * r.width, r.top + scrollY + Math.max(0, Math.min(1, p.ry)) * r.height]; }
    // that button is not on this screen: the block itself, by the shares of the block
    if (b) return (() => { const r = b[1].getBoundingClientRect(); return [r.left + scrollX + (p.fx ?? 0.5) * r.width, r.top + scrollY + Math.max(0, Math.min(1, p.fy ?? 0)) * r.height]; })();
    p = { ...p, fb: p.fb2 };
  }
  let a = list.find(([key]) => key === p.anchor), r;
  if (a) {
    r = a[1].getBoundingClientRect();
    const y = p.gy !== null && p.gy !== undefined ? r.bottom + p.gy : r.top + Math.max(0, Math.min(1, p.ry)) * r.height;
    return [r.left + scrollX + p.rx * r.width, y + scrollY];
  }
  a = p.fb && list.find(([key]) => key === p.fb); // my part of the step is closed on this screen: wait on its title row
  if (a) return (r = a[1].getBoundingClientRect(), [r.left + scrollX + Math.max(0, Math.min(1, p.rx)) * r.width, r.bottom + scrollY - 6]);
  return null;
}
const cursorEls = new Map();
function paintCursors() {
  if (removedHere) return;
  const seen = new Set();
  paintPings();
  paintDrafts();
  for (const p of cursorPrefs().others ? people : []) {
    const at = cursorPlace(p);
    if (!at) continue;
    seen.add(p.id);
    let c = cursorEls.get(p.id);
    if (!c) {
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 20 20');
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', 'M2 1.5 17 9.2l-6.6 1.6-3.3 6.4z');
      path.setAttribute('stroke', '#fff');
      path.setAttribute('stroke-width', '1.4');
      path.setAttribute('stroke-linejoin', 'round');
      svg.append(path);
      c = el('div', { class: 'cursor' }, svg, el('b'));
      $('cursors').append(c);
      cursorEls.set(p.id, c);
    }
    const color = colorOf(p.name);
    c.querySelector('path').setAttribute('fill', color);
    c.querySelector('b').style.background = color;
    c.querySelector('b').textContent = p.name;
    if (!c.pos) (c.pos = [...at]), (c.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px)`); // appears in place, not at the corner first
    c.target = at;
  }
  for (const [id, c] of cursorEls) if (!seen.has(id)) (c.remove(), cursorEls.delete(id));
  if (cursorEls.size && !glideFrame) glideFrame = requestAnimationFrame(glide);
}
// Updates come ~15 times a second: each frame the cursor covers a share of the way to the last one, so it glides
// instead of jumping, without waiting for the next point (the "lerp" way; perfect-cursors' splines would add a delay).
// One easing for cursors and the follow scroll: with two different lags a still cursor bobbed up and down on the
// follower's screen while the page rolled after the leader.
const EASE_MS = 80;
let glideFrame = 0, glideLast = 0;
function glide(now) {
  const k = 1 - Math.exp(-Math.min(now - (glideLast || now - 16), 100) / EASE_MS);
  glideLast = now;
  let moving = false;
  for (const c of cursorEls.values()) {
    if (!c.target) continue;
    const dx = c.target[0] - c.pos[0], dy = c.target[1] - c.pos[1];
    if (Math.hypot(dx, dy) > 800) c.pos = [...c.target]; // far away (another part of the page): jump, a long glide looks lost
    else if (Math.abs(dx) + Math.abs(dy) > 0.5) (moving = true, (c.pos[0] += dx * k), (c.pos[1] += dy * k));
    else c.pos = [...c.target];
    c.style.transform = `translate(${c.pos[0].toFixed(1)}px, ${c.pos[1].toFixed(1)}px)`;
  }
  glideFrame = moving ? requestAnimationFrame(glide) : ((glideLast = 0), 0);
}

// The strip on top (who, online, how far, which step), avatars on the step each of them has open, and their marks on it.
// Who checks which scenario: the server's assign.json, the same for everyone. Taking one is "/take"; the developer also
// drags a scenario onto a person.
let assignMap = {};
const takersOf = (id) => assignMap[id] || [];
const isMe = (n) => String(n || '').toLowerCase() === myName().toLowerCase();
function assign(scenario, name, on) {
  return put('assign', JSON.stringify({ scenario, name, on, by: myName() }));
}
function toggleTake(id) {
  return assign(id, myName(), !takersOf(id).some(isMe));
}
function paintTakes() {
  const mine = new Set(Object.keys(assignMap).filter((id) => takersOf(id).some(isMe)));
  for (const sc of scenarios) {
    if (!sc.take) continue;
    const others = takersOf(sc.id).filter((n) => !isMe(n)).map((name) => ({ name }));
    sc.takers.replaceChildren(...others.map((r) => el('span', { class: 'taker', title: T.takenBy(r.name) },
      el('i', { style: `background:${colorOf(r.name)}` }), r.name)));
    sc.take.classList.toggle('on', mine.has(sc.id));
    sc.take.replaceChildren(...(mine.has(sc.id) ? [icon('check'), T.takeMine] : [icon('take'), T.take]));
    sc.take.title = mine.has(sc.id) ? T.takeDrop : others.length ? T.takeAlso : T.takeHint;
  }
}

function paintPeople() {
  paintCursors();
  paintTakes();
  paintSides();
  const me = myName();
  const online = new Map();
  // One person in two tabs: the tab that leads a tour wins, so their avatar keeps its ring and click-to-follow.
  for (const p of people) if (!online.get(p.name.toLowerCase())?.lead) online.set(p.name.toLowerCase(), p);
  for (const id of order) {
    const e = els[id];
    const here = people.filter((p) => p.active === id && p.name !== me);
    e.here.replaceChildren(...[...new Map(here.map((p) => [p.name, p])).values()].map((p) => avatar(p.name, 'xs', { title: p.name })));
    e.others.replaceChildren(...reviewsList.filter((r) => r.name !== me && r.marks?.[id]).map((r) =>
      el('span', { class: 'om', title: r.name }, el('i', { style: `background:${colorOf(r.name)}` }), `${r.name}: ${T.tag[r.marks[id]]}`)));
  }
  const names = new Map();
  for (const r of reviewsList) names.set(r.name.toLowerCase(), { ...r });
  for (const p of people) if (!names.has(p.name.toLowerCase())) names.set(p.name.toLowerCase(), { name: p.name, owner: p.owner, claude: !!p.claude, counts: {}, total: order.length, current: p.active });
  if (!names.has(me.toLowerCase()) && me) names.set(me.toLowerCase(), { name: me, owner: !runInfo.guest, counts: {}, total: order.length, current: activeId });
  // Everyone as an avatar in the top bar, like in Figma: their colour, a green ring when on the page, the hint says how far.
  // Mine opens the name and colour; someone else's opens the step they are on.
  const all = [...names.values()].map((r) => {
    const mine = r.name.toLowerCase() === me.toLowerCase();
    const p = online.get(r.name.toLowerCase());
    const cur = (mine ? activeId : p?.active) || r.current;
    const done = Object.values(r.counts || {}).reduce((a, b) => a + b, 0);
    const where = cur && els[cur] && !r.finished ? ' · ' + T.step + ' ' + els[cur].index : '';
    // Claude (the session's MCP server, mcp.js) checks nothing itself: its hint says where it is, not how far.
    if (r.claude) return { r, mine: false, on: true, cur, tip: `${T.claudeName}${where} · ${T.online}` };
    const tip = `${r.name}${mine ? ' (' + T.you + ')' : ''}${r.owner && !mine ? ' · ' + T.owner : ''}: ${done}/${r.total}${r.finished ? ' · ' + T.doneMark : where}`
      + (mine ? '' : p ? ' · ' + T.online : r.updatedAt ? ' · ' + new Date(r.updatedAt).toLocaleString(LANG) : '');
    // Someone leading a tour: a click on their avatar follows them (again, after scrolling away).
    if (p?.lead && !mine) return { r, mine, on: true, cur, lead: p.id, tip: tip + ' · ' + T.leadingTip };
    return { r, mine, on: mine || !!p, cur, tip };
  }).sort((a, b) => (b.mine - a.mine) || (b.on - a.on));
  const cap = matchMedia('(max-width: 64rem)').matches ? 2 : 5; // a narrow top bar keeps me and one more, then +N
  const shown = all.slice(0, cap), more = all.slice(cap);
  const avs = shown.map(({ r, mine, on, cur, tip, lead }) => avatar(r.claude ? 'Claude' : r.name, 'md', { tag: 'button', type: 'button',
    cls: 'top-av' + (mine ? ' me' : '') + (on ? ' online' : ' away') + (r.finished ? ' done' : '') + (lead ? ' leading' : ''), 'aria-label': tip, 'data-tip': tip,
    onclick: mine ? rename : lead ? () => followAgain(lead) : () => cur && els[cur] && (activate(cur, false), els[cur].root.scrollIntoView({ block: 'center', behavior: 'smooth' })) }));
  if (more.length) avs.push(el('span', { class: 'avatar avatar-md top-av more', 'data-tip': more.map((x) => x.tip).join('\n') }, '+' + more.length));
  $('avatars').replaceChildren(...avs);
}

// The owner's name for the others: their account name until they change it.
// The colour row in the name window: its own label, the colours taken by others greyed out.
function whoColors() {
  if (!PALETTE.includes(myColor())) localStorage.removeItem('bugless:color');
  keepColorFree();
  $('who-colors').replaceChildren(el('p', { class: 'hint' }, T.colorPick), swatchRow(() => (sendPresence(true), paintPeople(), paintCursors())));
}
function rename() {
  $('who-title').textContent = runInfo.guest ? T.colorTitle : T.renameTitle;
  $('who-text').textContent = runInfo.guest ? T.colorText : T.renameText;
  $('who-ok').textContent = T.renameOk;
  $('who-name').value = myName();
  $('who-name').hidden = !!runInfo.guest; // a guest's name is who their results belong to: it stays
  whoColors();
  $('who').showModal();
  $('who-form').onsubmit = () => {
    const name = $('who-name').value.trim().slice(0, 60);
    const before = myName();
    if (name) localStorage.setItem('bugless:me', name);
    if (myName() !== before) openEvents();
    changed();
    paintPeople();
  };
}

function claudeLine() {
  return el('div', { class: 'claude-state ' + claudeNow }, el('span', { class: 'dot' }), el('span', {}, claudeText()));
}
let claudeFromSession = ''; // the short id of the Claude Code session that answers
const claudeText = () => (claudeNow === 'off' ? (runInfo.guest ? T.claudeState.offGuest : T.claudeState.offOwner)
  : claudeNow === 'auto' && claudeFromSession ? T.claudeState.autoSession(claudeFromSession) : T.claudeState[claudeNow]);
function setClaude(state) {
  if (!T.claudeState[state] && state !== 'off') return;
  const changedNow = state !== claudeNow;
  claudeNow = state;
  for (const n of document.querySelectorAll('.claude-state')) (n.className = 'claude-state ' + state, (n.lastChild.textContent = claudeText()));
  if (changedNow) refreshAsks();
}
