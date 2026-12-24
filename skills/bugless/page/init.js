// Start: load the run, steps and results, draw the page and wire the rest up. Loaded last.
// Loaded by page.html as a classic script: it shares the global scope with the other page/*.js, in the order listed there.
'use strict';

(async () => {
  try {
    const get = (p) => fetch(p, { cache: 'no-store' }).then(async (r) => { if (!r.ok) throw Object.assign(new Error(p + ': ' + r.status), { body: await r.text().catch(() => '') }); return r.json(); });
    const run = await get('run');
    runInfo = run;
    if (run.guest) await askName(); // a guest's results are their own: the server keeps them under this name
    const [st, res] = await Promise.all(['steps.json', 'results.json'].map(get));
    runName = run.name;
    steps = st;
    const local = JSON.parse(localStorage.getItem(storeKey()) || 'null');
    localNewer = !!local && (!res.updatedAt || local.updatedAt > res.updatedAt);
    results = localNewer ? { ...local, finished: false } : res; // only finish() may send finished: true
    results.steps ||= {};
  } catch (err) {
    if (err.body === 'removed') return showRemoved(); // removed from the review, then reloaded: the same page as live
    document.body.textContent = T.loadFailed + err.message;
    return;
  }
  render();
  const fitKeys = () => $('keys').classList.toggle('clipped', $('keys').scrollWidth > $('keys').clientWidth);
  fitKeys();
  addEventListener('resize', fitKeys);
  $('finish').addEventListener('click', finish);
  $('focus').addEventListener('click', () => setFocus(!document.body.classList.contains('focus')));
  $('general-btn').addEventListener('click', goGeneral);
  $('general-btn-text').textContent = T.generalBtn;
  $('general-btn').title = T.general + ' (g)';
  setFocus(localStorage.getItem('bugless:focus') === '1', false);
  $('review-back').addEventListener('click', () => $('review').close());
  $('review-ok').addEventListener('click', () => { $('review').close(); finishArmed = true; finish(); });
  $('theme').addEventListener('click', toggleTheme);
  const viewer = $('viewer');
  for (const [id, label, step] of [['viewer-close', T.close], ['viewer-prev', T.prevMedia, -1], ['viewer-next', T.nextMedia, 1]]) {
    Object.assign($(id), { title: label, ariaLabel: label, onclick: () => (step ? showMedia(viewing, step) : viewer.close()) });
  }
  zoom = pictureZoom($('viewer-stage'), (scale) => {
    $('viewer-zoom').hidden = scale === null;
    $('viewer-scale').textContent = Math.round((scale || 1) * 100) + '%';
    $('viewer-out').disabled = scale === 1;
  });
  for (const [id, label, act] of [['viewer-out', T.zoomOut, () => zoom.by(1 / 1.5)], ['viewer-scale', T.zoomFit, zoom.reset], ['viewer-in', T.zoomIn, () => zoom.by(1.5)]]) {
    Object.assign($(id), { title: label, ariaLabel: label, onclick: act });
  }
  viewer.addEventListener('click', (e) => { if (e.target === viewer || e.target.matches('.viewer-stage, .viewer-bar')) viewer.close(); });
  viewer.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'VIDEO') return; // arrows seek a focused video
    if (zoom.key(e)) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); showMedia(viewing, e.key === 'ArrowLeft' ? -1 : 1); }
  });
  viewer.addEventListener('close', () => {
    $('viewer-stage').replaceChildren(); // stops a playing video
    zoom.show(null);
    [...liveThumbs(), ...document.querySelectorAll('.drawing-open')].find((t) => t.dataset.src === viewing.dataset.src)?.focus(); // the opener may have been repainted away
  });
  if (localNewer) flush(); // edits made while the server was down
  refreshAsks();
  setupShared();
  enhanceDialogs();
  setupSides();
  setupTools();
  if (!runInfo.guest || myName()) keepColorFree(); // a stable colour before the first presence goes out
  connectLive();
})();
