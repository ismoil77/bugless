// Drawing the steps: render(), recheck blocks, general notes, API steps, focus mode, the review before finishing.
// Loaded by page.html as a classic script: it shares the global scope with the other page/*.js, in the order listed there.
'use strict';

const entry = (id) => (results.steps[id] ||= {});
const statusOf = (id) => results.steps[id]?.status;

function render() {
  document.documentElement.lang = LANG;
  document.title = steps.title + ' · bugless';
  $('title').textContent = steps.title;
  $('summary').textContent = steps.summary || '';
  $('run-name').textContent = runName;
  $('lang').append(...Object.keys(STRINGS).map((l) => el('button', { type: 'button', 'aria-pressed': String(l === LANG),
    onclick: () => { localStorage.setItem('bugless:lang', l); location.reload(); } }, l.toUpperCase()))); // state is saved; only a file still uploading is cut off
  $('keys').append(...T.keys.map(([k, v]) => el('span', {}, el('kbd', {}, k), ' ' + v)));
  $('done-title').textContent = T.done;
  $('done-text').textContent = T.doneText;

  if (steps.prepared?.length) {
    $('prepared').hidden = false;
    $('prepared-title').textContent = T.prepared;
    $('prepared-list').append(...steps.prepared.map((item) => el('div', { class: 'prep-row' },
      el('span', { class: 'prep-label' }, item.label), el('span', { class: 'prep-value' }, ...rich(item.text || item.url || item.file)),
      safeUrl(item.url) ? el('a', { class: 'btn btn-outline btn-sm', href: safeUrl(item.url), 'data-url': item.url, target: '_blank', rel: 'noopener' }, icon('external'), T.open)
        : item.file ? el('a', { class: 'btn btn-outline btn-sm', href: 'files/' + item.file, download: item.file }, icon('download'), T.download) : el('span'))));
  }

  steps.scenarios.forEach((sc, si) => {
    const list = el('div', { class: 'steps' });
    const count = el('span', { class: 'scenario-count' });
    // Who took this scenario: "I check this one", so two people do not do the same work twice.
    const takers = el('span', { class: 'takers' });
    const take = el('button', { class: 'take', type: 'button', onclick: () => toggleTake(sc.id) });
    const root = el('section', { class: 'scenario' },
      el('div', { class: 'scenario-head' }, el('span', { class: 'scenario-num' }, String(si + 1)),
        el('h2', { class: 'scenario-title' }, sc.title), takers, take, count), list);
    $('main').append(root);
    scenarios.push({ id: sc.id, root, count, takers, take, ids: sc.steps.map((s) => s.id) });
    sc.steps.forEach((st, i) => {
      order.push(st.id);
      const node = el('span', { class: 'node', 'aria-hidden': 'true' });
      const tag = el('span', { class: 'tag' });
      const here = el('span', { class: 'here' });
      const others = el('div', { class: 'others' });
      const row = el('button', { class: 'row', type: 'button', onclick: () => activate(st.id, false) }, // the clicked row stays under the mouse
        node, el('span', { class: 'do-line' }, ...rich(st.do)), el('span', { class: 'row-end' }, here, tag));
      const buttons = {};
      const segmented = el('div', { class: 'segmented', role: 'group' }, ...STATUSES.map((s) => (buttons[s] = el('button',
        { class: 'seg ' + s, type: 'button', 'aria-pressed': 'false', onclick: () => setStatus(st.id, s, true) },
        el('span', { class: 'dot' }), T[s], el('kbd', {}, s === 'skip' ? 's' : String(STATUSES.indexOf(s) + 1))))));
      const comment = el('textarea', { placeholder: T.comment, 'aria-label': T.comment,
        oninput: () => { entry(st.id).comment = comment.value; changed(); } });
      const media = el('div', { class: 'media' });
      const fileInput = el('input', { type: 'file', multiple: true, accept: 'image/*,video/*',
        onchange: () => { [...fileInput.files].forEach((f) => upload(st.id, f)); fileInput.value = ''; } });
      const attach = el('div', { class: 'attach' },
        el('label', { class: 'btn btn-outline btn-sm' }, icon('clip'), T.attach, fileInput), T.attachHint);
      const expect = el('div', { class: 'expect' },
        el('div', {}, el('span', { class: 'expect-label' }, T.expect), el('div', { class: 'expect-text' }, ...richLines(st.expect))),
        safeUrl(st.url) ? el('a', { class: 'btn btn-outline btn-sm', href: safeUrl(st.url), 'data-url': st.url, target: '_blank', rel: 'noopener' }, icon('external'), T.open) : null);
      const stepRoot = el('div', { class: 'step', id: 'step-' + st.id }, row,
        el('div', { class: 'body' }, expect, st.previous ? previousBlock(st.previous) : null, st.images?.length ? el('div', { class: 'gallery' }, ...st.images.map((f) => el('a', { href: 'files/' + f, target: '_blank', rel: 'noopener', title: f }, el('img', { src: 'files/' + f, alt: f, loading: 'lazy' }), el('span', {}, f.replace(/^ui-|\.png$/g, ''))))) : null, st.request ? apiBlock(st) : null, others, segmented, comment, media, attach, askBlock(st),
          el('div', { class: 'focus-nav' },
            el('button', { class: 'btn btn-outline', type: 'button', onclick: () => move(-1) }, T.prev),
            el('button', { class: 'btn btn-primary', type: 'button', onclick: () => move(1) }, T.next))));
      stepRoot.addEventListener('dragover', (e) => { e.preventDefault(); stepRoot.classList.add('drop'); });
      stepRoot.addEventListener('dragleave', () => stepRoot.classList.remove('drop'));
      stepRoot.addEventListener('drop', (e) => {
        e.preventDefault();
        stepRoot.classList.remove('drop');
        activate(st.id);
        [...e.dataTransfer.files].forEach((f) => upload(st.id, f));
      });
      list.append(stepRoot);
      els[st.id] = { root: stepRoot, node, index: `${si + 1}.${i + 1}`, tag, here, others, buttons, comment, media };
      comment.value = results.steps[st.id]?.comment || '';
    });
  });
  renderGeneral();
  $('top-strip').append(...order.map(() => el('span', { class: 'cell' })));
  order.forEach(paintStep);
  paintHeader();
  paintTheme();
  activate(order.find((id) => !statusOf(id)) || order[0], false);
}

// --- Recheck: the previous result of the step and the fix made since
function previousBlock(b) {
  return el('div', { class: 'before' },
    el('div', { class: 'was ' + (b.status || '') },
      el('div', { class: 'lbl' }, T.was, b.status ? el('span', { class: 'pill ' + b.status }, T.tag[b.status]) : null),
      b.comment ? el('div', {}, ...rich(b.comment)) : null,
      b.media?.length ? el('div', { class: 'imgs' }, ...b.media.map((f) => preview('files/' + f))) : null),
    el('div', { class: 'fixed' }, el('div', { class: 'lbl' }, b.status === 'pass' ? T.nearby : T.fixed), el('div', {}, ...(b.fix ? md(b.fix) : [T.fixUnknown]))));
}

// --- General notes: one card after the scenarios, kept as results.steps._general (no status, never counted)
const GENERAL = '_general';
const generalEls = {};
function renderGeneral() {
  const st = { id: GENERAL, do: T.general, expect: '' };
  const comment = el('textarea', { placeholder: T.generalPlaceholder, 'aria-label': T.general,
    oninput: () => { entry(GENERAL).comment = comment.value; results.note = comment.value; changed(); } }); // note: the same field testdrive uses
  comment.value = results.steps[GENERAL]?.comment ?? results.note ?? '';
  const media = el('div', { class: 'media' });
  const fileInput = el('input', { type: 'file', multiple: true, accept: 'image/*,video/*',
    onchange: () => { [...fileInput.files].forEach((f) => upload(GENERAL, f)); fileInput.value = ''; } });
  const card = el('div', { class: 'card', id: 'general' },
    el('p', { class: 'hint' }, T.generalHint), comment, media,
    el('div', { class: 'attach' }, el('label', { class: 'btn btn-outline btn-sm' }, icon('clip'), T.attach, fileInput), T.attachHint),
    askBlock(st));
  card.addEventListener('dragover', (e) => { e.preventDefault(); card.classList.add('drop'); });
  card.addEventListener('dragleave', () => card.classList.remove('drop'));
  card.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); card.classList.remove('drop'); [...e.dataTransfer.files].forEach((f) => upload(GENERAL, f)); });
  Object.assign(generalEls, { comment, media });
  $('main').append(el('section', { class: 'general' },
    el('div', { class: 'scenario-head' }, el('span', { class: 'scenario-num' }, icon('pen')), el('h2', { class: 'scenario-title' }, T.general)), card));
  paintMedia(GENERAL, media);
}
function goGeneral() {
  if (document.body.classList.contains('focus')) setFocus(false, false);
  $('general').scrollIntoView({ block: 'center' });
  generalEls.comment.focus({ preventScroll: true });
}

// --- API steps
function apiBlock(st) {
  const r = st.request;
  const out = el('pre', { hidden: true });
  const show = (res) => {
    status.hidden = false;
    status.className = 'api-status ' + (res.status >= 200 && res.status < 300 ? 'ok' : res.status >= 400 || !res.status ? 'bad' : 'warn');
    status.textContent = res.status ? `${res.status} · ${res.ms} ms` : T.apiNoAnswer;
    out.hidden = false;
    out.textContent = res.body || '';
  };
  const status = el('span', { class: 'api-status', hidden: true });
  const btn = el('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: async () => {
    btn.disabled = true;
    btn.lastChild.textContent = T.apiRunning;
    try {
      const resp = await fetch('try/' + st.id, { method: 'PUT', headers: { 'X-Bugless-Run': runName } });
      show(await resp.json());
    } catch (e) {
      toast('error', T.apiNoAnswer, { description: String(e) });
    }
    btn.disabled = false;
    btn.lastChild.textContent = T.apiRun;
  } }, icon('play'), el('span', {}, T.apiRun));
  fetch('api/' + st.id, { cache: 'no-store' }).then((resp) => (resp.ok ? resp.json() : null)).then((res) => res && show(res), () => {});
  const body = r.body === undefined ? '' : (typeof r.body === 'string' ? r.body : JSON.stringify(r.body, null, 2));
  return el('div', { class: 'api' },
    el('div', { class: 'api-head' }, el('span', { class: 'method' }, String(r.method || 'GET').toUpperCase()), el('span', { class: 'url', title: r.url }, r.url), status, btn),
    body ? el('pre', {}, body) : null, out);
}

// --- Focus mode: one step on the screen
function setFocus(on, scroll = true) {
  document.body.classList.toggle('focus', on);
  localStorage.setItem('bugless:focus', on ? '1' : '');
  $('focus-text').textContent = on ? T.focusOff : T.focus;
  $('focus').title = (on ? T.focusOff : T.focus) + ' (f)';
  if (scroll && activeId) els[activeId].root.scrollIntoView({ block: 'start' });
}

// --- Review before finishing
const clip = (s, n) => s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
function openReview() {
  const n = { pass: 0, issue: 0, fail: 0, skip: 0, none: 0 };
  order.forEach((id) => n[statusOf(id) || 'none']++);
  $('review-title').textContent = T.reviewTitle;
  $('review-counts').replaceChildren(...Object.entries(n).filter(([, v]) => v).map(([k, v]) => el('span', { class: 'pill ' + k }, `${v} ${T.count[k]}`)));
  const need = order.filter((id) => ['fail', 'issue', undefined].includes(statusOf(id) || undefined));
  // What still needs a look, by scenario: one even row per step, a coloured dot for its status, a click goes to the step.
  const go = (id) => () => { $('review').close(); activate(id, false); els[id].root.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
  const rows = [];
  steps.scenarios.forEach((sc, si) => {
    const ids = sc.steps.map((x) => x.id).filter((id) => need.includes(id));
    if (!ids.length) return;
    rows.push(el('li', { class: 'rv-sc' }, el('span', { class: 'rv-n' }, String(si + 1)), el('span', { class: 'rv-t' }, sc.title), el('span', { class: 'rv-c' }, String(ids.length))));
    for (const id of ids) {
      const st = statusOf(id) || 'none', text = findStep(id).do.replace(/`/g, '');
      rows.push(el('li', { class: 'rv-row', tabIndex: 0, title: text, onclick: go(id), onkeydown: (e) => e.key === 'Enter' && go(id)() },
        el('span', { class: 'rv-dot ' + st }), el('span', { class: 'rv-n' }, els[id].index), el('span', { class: 'rv-t' }, text),
        el('span', { class: 'rv-s' }, st === 'none' ? T.count.none : T.tag[st]), icon('right')));
    }
  });
  const gen = results.steps[GENERAL]?.comment?.trim();
  $('review-list').className = 'rv';
  $('review-list').replaceChildren(...(need.length ? [] : [el('li', { class: 'rv-empty' }, icon('check'), T.reviewAllDone)]), ...rows,
    el('li', { class: 'rv-row rv-general', tabIndex: 0, onclick: () => { $('review').close(); goGeneral(); } },
      el('span', { class: 'rv-dot pen' }, icon('pen')), el('span', { class: 'rv-t' }, gen ? `${T.general}: ${clip(gen, 120)}` : T.reviewNoGeneral), icon('right')));
  $('review-ok').textContent = T.reviewOk;
  $('review-back').textContent = T.reviewBack;
  $('review').showModal();
}
