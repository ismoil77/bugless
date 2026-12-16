// Shared runs: the reviewer's name, the Stand and Share buttons and dialogs.
// Loaded by page.html as a classic script: it shares the global scope with the other page/*.js, in the order listed there.
'use strict';

// --- Shared runs: the reviewer's name (asked once), who else checks, taking the stand.
const nativeFetch = window.fetch.bind(window);
window.fetch = (u, o = {}) => (reviewer ? nativeFetch(u, { ...o, headers: { ...(o.headers || {}), 'X-Bugless-Reviewer': encodeURIComponent(reviewer) } }) : nativeFetch(u, o));

// Whether the server lets this browser be `name`: '' yes, else 'taken' (someone else here has it) or 'reserved'.
async function nameRefused(name) {
  try {
    const r = await nativeFetch('run', { cache: 'no-store', headers: { 'X-Bugless-Reviewer': encodeURIComponent(name) } });
    return r.status === 409 ? ((await r.text()).includes('reserved') ? 'reserved' : 'taken') : '';
  } catch { return ''; }
}
async function askName() {
  reviewer = (localStorage.getItem('bugless:reviewer') || '').trim();
  if (reviewer && !(await nameRefused(reviewer))) return;
  if (reviewer) (localStorage.removeItem('bugless:reviewer'), (reviewer = ''));
  $('who-title').textContent = T.whoTitle;
  $('who-text').textContent = T.whoText;
  $('who-ok').textContent = T.whoOk;
  const dlg = $('who');
  whoColors();
  fetch('presence', { cache: 'no-store' }).then((r) => r.json()).then((list) => { people = list.filter((p) => p.id !== TAB); whoColors(); }).catch(() => {});
  dlg.addEventListener('cancel', (e) => e.preventDefault()); // a guest without a name has nowhere to save
  dlg.showModal();
  return new Promise((resolve) => $('who-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('who-name').value.trim().slice(0, 60);
    if (!name) return;
    const why = await nameRefused(name);
    if (why) { $('who-text').textContent = why === 'reserved' ? T.nameReserved : T.nameTaken(name); $('who-name').select(); return; }
    reviewer = name;
    localStorage.setItem('bugless:reviewer', reviewer);
    dlg.close();
    resolve();
  }));
}

// --- The Stand and Share buttons, and "who checks what".
function setupShared() {
  if (runInfo.guest) T.doneText = T.guestDone;
  const standBtn = $('stand-btn');
  standBtn.hidden = runInfo.guest && !runInfo.stand; // the owner always sees it: it says how to make a stand
  standBtn.title = T.standBtn;
  $('stand-btn-text').textContent = T.standBtn;
  $('stand-btn').title = T.standBtn;
  standBtn.addEventListener('click', openStand);
  $('stand').addEventListener('close', () => clearTimeout(standPoll));
  if (!runInfo.guest) {
    const shareBtn = $('share-btn');
    shareBtn.hidden = false;
    shareBtn.title = T.shareBtn;
    $('share-btn-text').textContent = T.shareBtn;
    $('share-btn').title = T.shareBtn;
    shareBtn.addEventListener('click', openShare);
    $('sharedlg').addEventListener('close', () => clearTimeout(sharePoll));
  }
  loadReviews();
}

const present = (...a) => a.filter((x) => x !== null && x !== undefined && x !== false); // replaceChildren would print null
const dlgHead = (title, text) => [el('h2', {}, title), text ? el('p', { class: 'hint' }, text) : null];
const closeBtn = () => null; // every dialog has the cross in its corner and closes on a click outside
function linkRow(label, url) {
  const input = el('input', { type: 'text', readonly: true, value: url, onfocus: (e) => e.target.select() });
  const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).catch(() => { input.select(); document.execCommand('copy'); })
    .then(() => toast('success', T.copied, { duration: 1500, icon: 'copy' }));
  return el('div', { class: 'link-row' }, label ? el('span', { class: 'what' }, label) : null, input,
    el('button', { class: 'btn btn-outline btn-sm', type: 'button', onclick: copy }, icon('copy'), T.copy));
}

let standPoll;
async function openStand() {
  if (!$('stand').open) $('stand').showModal();
  clearTimeout(standPoll);
  const box = $('stand-body');
  const links = el('div', { class: 'links' },
    el('a', { class: 'btn btn-primary btn-sm', href: 'stand/take-stand.cmd', download: 'take-stand.cmd' }, icon('download'), T.standWin),
    el('a', { class: 'btn btn-outline btn-sm', href: 'stand/take-stand.sh', download: 'take-stand.sh' }, icon('download'), T.standUnix));
  if (runInfo.guest) {
    // Only the "Open" links change, in place: no reload, nothing on the page moves.
    const where = el('p', { class: 'hint' });
    const showWhere = () => (where.textContent = ownStand() ? T.standOwnOn(runInfo.app.from) : T.standOwnOff);
    const own = el('input', { type: 'checkbox', onchange: (e) => {
      localStorage.setItem('bugless:ownStand', e.target.checked ? '1' : '');
      for (const a of document.querySelectorAll('a[data-url]')) a.href = safeUrl(a.dataset.url) || a.href;
      showWhere();
    } });
    own.checked = ownStand();
    showWhere();
    return box.replaceChildren(...present(...dlgHead(T.standTitle), el('ol', {}, ...T.standSteps.map((t) => el('li', {}, t))), links,
      runInfo.app ? el('label', { class: 'check' }, own, el('span', {}, T.standOwn)) : null, runInfo.app ? where : null, closeBtn('stand')));
  }
  let st;
  try { st = await (await fetch('stand-state', { cache: 'no-store' })).json(); } catch { return; }
  const pack = el('button', { class: st.ready ? 'btn btn-outline btn-sm' : 'btn btn-primary btn-sm', type: 'button', onclick: async () => { await put('stand-pack', '{}'); openStand(); } }, icon('server'), st.ready ? T.standRepack : T.standPack);
  const log = st.pack.log ? el('pre', { class: 'log' }, st.pack.log.trim().split('\n').slice(-14).join('\n')) : null;
  let body;
  if (st.pack.running) {
    body = [el('p', { class: 'hint' }, T.standPacking), log];
    standPoll = setTimeout(openStand, 1500);
  } else if (st.ready) {
    const made = runInfo.standMade ? new Date(runInfo.standMade).toLocaleString(LANG) : '';
    body = [el('p', { class: 'hint' }, T.standReady(made)), st.pack.ok === false ? el('p', { class: 'err' }, T.standPackFailed) : null, st.pack.ok === false ? log : null,
      el('p', { class: 'hint' }, T.standTry), links, el('div', { class: 'links' }, pack)];
  } else if (st.config) {
    body = [el('p', { class: 'hint' }, st.stale ? T.standStale : T.standNoBundle), st.pack.ok === false ? el('p', { class: 'err' }, T.standPackFailed) : null, st.pack.ok === false ? log : null, el('div', { class: 'links' }, pack)];
  } else body = [el('p', { class: 'hint' }, T.standNoConfig)];
  if (st.ready && !runInfo.stand) (runInfo.stand = true);
  box.replaceChildren(...present(...dlgHead(T.standOwnerTitle), ...body, closeBtn('stand')));
}

let sharePoll;
async function openShare(info) {
  if (!$('sharedlg').open) $('sharedlg').showModal();
  clearTimeout(sharePoll);
  if (!info || info instanceof Event) {
    try { info = await (await fetch('share', { cache: 'no-store' })).json(); } catch { return; }
  }
  const toggle = (body) => async () => {
    try { openShare(await (await put('share', JSON.stringify(body))).json()); } catch { toast('error', T.saveFailed); }
  };
  const state = (on) => el('span', { class: 'state' + (on ? ' on' : '') }, on ? T.shStateOn : T.shStateOff);
  const rows = (kind) => info.links.filter((l) => l.kind === kind).flatMap((l) => [linkRow(T.shPage, l.page)]);
  const lan = el('div', { class: 'share-sec' }, el('h3', {}, icon('wifi'), T.shLan, state(info.lan)), el('p', { class: 'hint' }, T.shLanHint),
    ...(info.lan ? (rows('lan').length ? rows('lan') : [el('p', { class: 'err' }, T.shNoIp)]) : []),
    ...(info.lan && info.firewall ? [el('p', { class: 'err' }, T.shFirewall), linkRow('', info.firewall.cmd)] : []),
    el('button', { class: 'btn btn-sm ' + (info.lan ? 'btn-outline' : 'btn-primary'), type: 'button', onclick: toggle({ lan: !info.lan }) }, info.lan ? T.shOff : T.shOn));
  const h = info.https;
  const httpsBody = h.status === 'on' ? rows('https')
    : h.status === 'starting' ? [el('p', { class: 'hint' }, h.note ? T.shDownloading : T.shStarting)]
    : h.status === 'error' ? present(el('p', { class: 'err' }, h.install ? h.error : T.shNoNet), el('p', { class: 'hint' }, h.install ? T.shInstall : h.error), h.install ? linkRow('', h.install) : null) : [];
  const https = el('div', { class: 'share-sec' }, el('h3', {}, icon('globe'), T.shHttps, state(h.status === 'on')), el('p', { class: 'hint' }, T.shHttpsHint), ...httpsBody,
    h.status === 'starting' ? null : el('button', { class: 'btn btn-sm ' + (h.status === 'on' ? 'btn-outline' : 'btn-primary'), type: 'button', onclick: toggle({ https: h.status !== 'on' }) },
      h.status === 'on' ? T.shOff : h.status === 'error' ? T.shRetry : T.shOn));
  const pm = info.permanent || { status: 'off' };
  const pmBody = pm.status === 'on' ? rows('permanent')
    : pm.status === 'login' ? (pm.login ? [el('p', { class: 'hint' }, T.pmLogin), linkRow(T.pmCode, pm.login.code),
        el('div', { class: 'links' }, el('a', { class: 'btn btn-primary btn-sm', href: pm.login.url, target: '_blank', rel: 'noopener' }, icon('external'), T.pmOpenLogin))]
      : [el('p', { class: 'hint' }, pm.text ? T.pmLoginRaw : T.shStarting), pm.text ? el('pre', { class: 'log' }, pm.text) : null])
    : pm.status === 'starting' ? [el('p', { class: 'hint' }, pm.note ? T.pmDownloading : T.pmStarting)]
    : pm.status === 'error' ? present(el('p', { class: 'err' }, pm.error), pm.install ? linkRow('', pm.install) : null) : [];
  const permanent = el('div', { class: 'share-sec' }, el('h3', {}, icon('globe'), T.pmTitle, state(pm.status === 'on')), el('p', { class: 'hint' }, T.pmHint), ...pmBody,
    ['starting', 'login'].includes(pm.status) ? null : el('button', { class: 'btn btn-sm ' + (pm.status === 'on' ? 'btn-outline' : 'btn-primary'), type: 'button', onclick: toggle({ permanent: pm.status !== 'on' }) },
      pm.status === 'on' ? T.shOff : pm.status === 'error' ? T.shRetry : T.shOn));
  const fixed = rows('host').length ? el('div', { class: 'share-sec' }, el('h3', {}, icon('globe'), T.shHost), ...rows('host')) : null;
  $('share-body').replaceChildren(...present(...dlgHead(T.shareTitle, T.shareIntro), lan, permanent, https, fixed,
    el('p', { class: 'hint' }, info.app ? T.shApp(info.app) : T.shNoApp), el('p', { class: 'hint' }, T.shPermanent), closeBtn('sharedlg')));
  if (h.status === 'starting' || ['starting', 'login'].includes(pm.status)) sharePoll = setTimeout(openShare, 1200);
}
