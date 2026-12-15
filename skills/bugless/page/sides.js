// Dialogs (cross, backdrop, Esc) and the side panels: scenarios and steps, people.
// Loaded by page.html as a classic script: it shares the global scope with the other page/*.js, in the order listed there.
'use strict';

// --- Dialogs: a cross in the corner of each, a click on the dimmed backdrop closes it, Esc too (the browser's own).
function enhanceDialogs() {
  for (const d of document.querySelectorAll('dialog')) {
    if (d.id === 'viewer' || d.id === 'marker') continue; // they have their own bars
    const x = el('button', { class: 'dlg-x', type: 'button', title: T.close, 'aria-label': T.close, onclick: () => d.close() }, icon('x'));
    d.prepend(x);
    d.addEventListener('click', (e) => {
      if (e.target !== d || (d.id === 'who' && !myName())) return; // a guest without a name must give one
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
    });
    if (d.id === 'who') new MutationObserver(() => (x.hidden = !myName())).observe(d, { attributes: true });
  }
}

// --- Side panels. Left: scenarios and steps with marks and who took them (drag a scenario onto a person to give it).
// Right: who checks (drop targets) and the chat with the activity feed.
const scNum = (id) => scenarios.findIndex((sc) => sc.id === id) + 1;
const stepByRef = (ref) => order.find((id) => els[id]?.index === ref);
function setupSides() {
  document.body.classList.add('sides');
  $('nav-title').textContent = T.navTitle;
  $('chat-title').textContent = T.chatTitle;
  $('nav-btn').title = T.navBtn;
  $('chat-btn').title = T.chatBtn;
  $('chat-input').placeholder = T.chatPlaceholder;
  $('chat-hint').textContent = T.chatHint;
  $('people-label').textContent = T.peopleLabel;
  $('feed-label').textContent = T.feedLabel;
  for (const [id, title] of [['nav-btn', T.navBtn], ['chat-btn', T.chatBtn], ['nav-x', T.close], ['chat-x', T.close]]) $(id).setAttribute('aria-label', title);
  $('nav-x').title = $('chat-x').title = T.close;
  const body = document.body;
  const toggle = (cls) => { body.classList.toggle(cls); if (cls === 'chat-open' && body.classList.contains(cls)) (unread = 0, paintBadge(), $('chat-input').focus()); };
  // The menu button always does something you can see: a drawer over the page on narrow screens and in focus mode,
  // on a wide screen it slides the docked panel away and back (remembered per browser).
  const navHidden = (on) => { body.classList.toggle('nav-hidden', on); localStorage.setItem('bugless:nav-hidden', on ? '1' : ''); };
  if (localStorage.getItem('bugless:nav-hidden') === '1') body.classList.add('nav-hidden');
  $('nav-btn').onclick = () => {
    body.classList.remove('chat-open');
    if (navIsDrawer()) toggle('nav-open');
    else navHidden(!body.classList.contains('nav-hidden'));
  };
  $('chat-btn').onclick = () => (body.classList.remove('nav-open'), toggle('chat-open'));
  $('side-scrim').onclick = closeDrawers;
  $('nav-x').onclick = () => (closeDrawers(), $('nav-btn').focus());
  $('chat-x').onclick = () => (closeDrawers(), $('chat-btn').focus());
  // Esc closes an open drawer (fields and menus handle their own Esc first; an open dialog keeps it).
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || !body.matches('.nav-open, .chat-open') || document.querySelector('dialog[open]')) return;
    const was = body.classList.contains('nav-open') ? 'nav-btn' : 'chat-btn';
    closeDrawers();
    if (!document.activeElement || document.activeElement === body || $('nav').contains(document.activeElement) || $('chatp').contains(document.activeElement)) $(was).focus();
  });
  // Leaving or entering focus mode on a wide screen changes what the left panel is: drop a stale "open".
  let wasFocus = body.classList.contains('focus');
  new MutationObserver(() => { const f = body.classList.contains('focus'); if (f !== wasFocus) (wasFocus = f, body.classList.remove('nav-open')); }).observe(body, { attributes: true, attributeFilter: ['class'] });
  // The reviewers list folds away to give the chat more room; remembered per browser.
  const fold = (on) => {
    $('people-sec').classList.toggle('folded', on);
    $('people-toggle').setAttribute('aria-expanded', String(!on));
    $('people-toggle').title = on ? T.peopleUnfold : T.peopleFold;
  };
  fold(localStorage.getItem('bugless:people-folded') === '1');
  // The feed keeps its last message in view when the panel around it changes size (people come and go, the list folds).
  const feed = $('feed');
  let feedAtEnd = true;
  feed.addEventListener('scroll', () => (feedAtEnd = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 40), { passive: true });
  new ResizeObserver(() => feedAtEnd && (feed.scrollTop = feed.scrollHeight)).observe(feed);
  $('people-toggle').onclick = () => { const on = !$('people-sec').classList.contains('folded'); fold(on); localStorage.setItem('bugless:people-folded', on ? '1' : ''); };
  setupComposer();
  loadChat();
  fetch('assign', { cache: 'no-store' }).then((r) => r.json()).then((a) => { assignMap = a; paintTakes(); paintSides(); }).catch(() => {});
  // Scenario headers in the page take a drop too: a person chip dragged onto them (from the right panel).
  scenarios.forEach((sc) => sc.take && dropZone(sc.root.querySelector('.scenario-head'), (d) => d.person && giveScenario(sc.id, d.person)));
  paintSides();
}
const narrow = () => matchMedia('(max-width: 83.99rem)').matches;
// The steps panel is a drawer on narrow screens and in focus mode; the chat panel only on narrow screens.
const navIsDrawer = () => narrow() || document.body.classList.contains('focus');
function closeDrawers() { document.body.classList.remove('nav-open', 'chat-open'); }

function dragData(e, data) { e.dataTransfer.setData('application/x-bugless', JSON.stringify(data)); e.dataTransfer.effectAllowed = 'link'; }
function dropZone(node, onDrop) {
  node.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('application/x-bugless')) (e.preventDefault(), node.classList.add('drop')); });
  node.addEventListener('dragleave', () => node.classList.remove('drop'));
  node.addEventListener('drop', (e) => {
    node.classList.remove('drop');
    let d;
    try { d = JSON.parse(e.dataTransfer.getData('application/x-bugless')); } catch { return; }
    e.preventDefault();
    onDrop(d);
  });
}
function giveScenario(id, name) {
  if (runInfo.guest && !isMe(name)) return toast('info', T.onlyOwnerGive);
  assign(id, name, true);
  if (!isMe(name)) toast('success', T.assignedTo(scNum(id), name), { duration: 2500 });
}

function paintSides() {
  if (!scenarios.length) return;
  // left
  const done = order.filter((id) => statusOf(id)).length;
  $('nav-sub').textContent = `${done}/${order.length}`;
  $('nav-body').replaceChildren(...steps.scenarios.map((sc, si) => {
    const ids = sc.steps.map((x) => x.id);
    const head = el('div', { class: 'nav-sc-head', draggable: 'true', title: T.navHint },
      el('span', { class: 'n' }, String(si + 1)), el('span', { class: 't' }, sc.title),
      el('span', { class: 'avs' }, ...takersOf(sc.id).map((n) => el('i', { style: `background:${colorOf(n)}`, title: T.takenBy(n) }, initials(n)))),
      el('span', { class: 'c' }, `${ids.filter((id) => statusOf(id)).length}/${ids.length}`));
    const box = el('div', { class: 'nav-sc' }, head, ...sc.steps.map((st) => el('button', {
      class: 'nav-step' + (st.id === activeId ? ' on' : ''), type: 'button', title: st.do,
      onclick: () => { activate(st.id); els[st.id].root.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (navIsDrawer()) document.body.classList.remove('nav-open'); },
    }, el('span', { class: 'd ' + (statusOf(st.id) || '') }), el('span', { class: 'x' }, els[st.id].index), el('span', { class: 't' }, String(st.do).replace(/`/g, '')))));
    head.addEventListener('dragstart', (e) => (dragData(e, { scenario: sc.id }), box.classList.add('dragging')));
    head.addEventListener('dragend', () => box.classList.remove('dragging'));
    return box;
  }), el('p', { class: 'nav-hint' }, T.navHint));
  // right: people
  const names = new Map();
  const add = (name, extra) => name && !names.has(name.toLowerCase()) && names.set(name.toLowerCase(), { name, ...extra });
  add(myName(), { me: true, online: true, owner: !runInfo.guest });
  for (const p of people) add(p.name, { online: true, owner: p.owner, active: p.active });
  for (const r of reviewsList) add(r.name, { owner: r.owner });
  for (const r of reviewsList) Object.assign(names.get(r.name.toLowerCase()) || {}, { review: r });
  for (const p of people) Object.assign(names.get(p.name.toLowerCase()) || {}, { online: true, active: p.active });
  $('people-count').textContent = String(names.size);
  $('people').replaceChildren(...[...names.values()].map((p) => {
    const d = p.me ? done : Object.values(p.review?.counts || {}).reduce((a, b) => a + b, 0);
    const at = p.me ? activeId : p.active;
    const mine = Object.keys(assignMap).filter((id) => takersOf(id).some((n) => n.toLowerCase() === p.name.toLowerCase())).map(scNum).filter(Boolean);
    const row = el('div', { class: 'person', draggable: 'true', title: p.me ? '' : '@' + p.name,
      onclick: () => { if (p.me) rename(); else mentionInto('@' + p.name + ' '); } },
      el('span', { class: 'av' + (p.online ? ' on' : ''), style: `background:${colorOf(p.name)}` }, initials(p.name)),
      el('span', {}, el('span', { class: 'nm' }, p.name + (p.me ? ` (${T.you})` : p.owner ? ` · ${T.owner}` : '')),
        mine.length ? el('div', { class: 'sc' }, mine.map((n) => '#' + n).join(' ')) : null),
      el('span', { class: 'sub' }, T.progressOf(d, order.length) + (at && els[at] ? ' · ' + T.nowAt(els[at].index) : '')),
      !runInfo.guest && !p.me && !p.owner ? el('button', { class: 'kick', type: 'button', title: T.kickHint(p.name), onclick: (e) => (e.stopPropagation(), kick(p.name, true)) }, icon('x')) : null);
    row.addEventListener('dragstart', (e) => dragData(e, { person: p.name }));
    dropZone(row, (dd) => dd.scenario && giveScenario(dd.scenario, p.name));
    return row;
  }), ...(names.size < 2 ? [el('p', { class: 'nav-hint' }, T.peopleNone)] : []),
  ...(!runInfo.guest && bannedList.length ? [el('div', { class: 'banned' }, el('span', {}, T.bannedList), ...bannedList.map((n) =>
    el('button', { class: 'chip', type: 'button', title: T.unkickHint, onclick: () => kick(n, false) }, icon('undo'), n)))] : []));
}
