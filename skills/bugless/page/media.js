// One step on the screen: its status and attachments, the full-screen viewer, the header, theme, moving between steps.
// Loaded by page.html as a classic script: it shares the global scope with the other page/*.js, in the order listed there.
'use strict';

function paintStep(id) {
  if (id === '_general') return paintMedia(id, generalEls.media);
  const s = statusOf(id), e = els[id];
  e.root.classList.toggle('done', !!s);
  e.root.dataset.status = s || '';
  e.node.replaceChildren(s ? icon(STATUS_ICON[s]) : document.createTextNode(e.index.split('.')[1]));
  e.node.title = s ? `${e.index} · ${T.tag[s]}` : e.index;
  const recheck = !s && findStep(id).previous;
  e.tag.className = 'tag ' + (s || (recheck ? 'recheck' : ''));
  e.tag.textContent = s === 'issue' || s === 'fail' ? T.tag[s] : recheck ? T.recheck : '';
  for (const k of STATUSES) e.buttons[k].setAttribute('aria-pressed', String(k === s));
  paintMedia(id, e.media);
}

// General notes are kept as the step '_general' (comment, media); noteMedia mirrors their files in testdrive's field.
const mediaOf = (id) => { const m = results.steps[id]?.media; return Array.isArray(m) ? m : []; };
const setMedia = (id, list) => { entry(id).media = list; if (id === GENERAL) results.noteMedia = list; };
function paintMedia(id, box = id === GENERAL ? generalEls.media : els[id].media) {
  box.replaceChildren(...mediaOf(id).map((p) => {
    const video = isVideo(p);
    return el('div', { class: 'thumb' }, preview(p),
      video ? null : el('button', { class: 'remove mark', type: 'button', title: T.mark, 'aria-label': T.mark, onclick: () => openMarker(id, p) }, icon('pen')),
      el('button', { class: 'remove', type: 'button', title: T.remove, 'aria-label': T.remove,
      onclick: () => { setMedia(id, mediaOf(id).filter((m) => m !== p)); paintStep(id); changed(); } }, icon('x')));
  }));
}

const isVideo = (p) => /\.(webm|mp4|mov|mkv|ogv)$/i.test(p);
const preview = (p) => el('button', { class: 'thumb-open', type: 'button', title: T.view, 'aria-label': T.view, 'data-src': p,
  onclick: (e) => openViewer(e.currentTarget) },
  isVideo(p) ? el('video', { src: p, preload: 'metadata', muted: true }) : el('img', { src: p, alt: p }), thumbIcon(isVideo(p) ? 'play' : 'expand'));
const thumbIcon = (name) => { const i = icon(name); i.classList.add(name); return i; };

// Full-screen viewer: pages through every attachment on the page in page order, this run's and last run's (recheck), wrapping at both ends.
// An upload that finishes meanwhile repaints the thumbs, so the shown one is found again by its file.
let viewing = null;
let zoom = null;
function setupZoom() {
  zoom = pictureZoom($('viewer-stage'), (scale) => {
    $('viewer-zoom').hidden = scale === null;
    $('viewer-scale').textContent = Math.round((scale || 1) * 100) + '%';
    $('viewer-out').disabled = scale === 1;
  });
  for (const [id, label, act] of [['viewer-out', T.zoomOut, () => zoom.by(1 / 1.5)], ['viewer-scale', T.zoomFit, zoom.reset], ['viewer-in', T.zoomIn, () => zoom.by(1.5)]]) {
    Object.assign($(id), { title: label, ariaLabel: label, onclick: act });
  }
}
const liveThumbs = () => [...document.querySelectorAll('.thumb-open')];
// A picture Claude drew in an answer or in the chat. As an <img> it cannot run scripts or load anything.
function drawing(svg) {
  const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return el('button', { class: 'drawing-open', type: 'button', title: T.view, 'aria-label': T.view, 'data-src': src, onclick: (e) => openViewer(e.currentTarget) },
    el('img', { class: 'answer-svg', alt: '', src }));
}
function openViewer(thumb) {
  showMedia(thumb);
  $('viewer').showModal();
}
function showMedia(from, by = 0) {
  const gallery = from.matches('.drawing-open') ? [from] : liveThumbs(); // a picture Claude drew opens alone
  if (by && gallery.length < 2) return; // nothing to page to; would restart a playing video
  const at = (Math.max(0, gallery.findIndex((t) => t.dataset.src === from.dataset.src)) + by + gallery.length) % gallery.length;
  const thumb = (viewing = gallery[at]), p = thumb.dataset.src, step = els[thumb.closest('.step')?.id.slice('step-'.length)];
  const shown = isVideo(p) ? el('video', { src: p, controls: true, autoplay: true }) : el('img', { src: p, alt: p.startsWith('data:') ? '' : p, class: p.startsWith('data:image/svg') ? 'drawing' : null });
  $('viewer-stage').replaceChildren(shown);
  zoom.show(shown.tagName === 'IMG' ? shown : null);
  $('viewer-caption').textContent = [gallery.length > 1 ? `${at + 1} / ${gallery.length}` : null,
    step ? `${T.step} ${step.index}` : null, thumb.closest('.general') ? T.general : null, thumb.closest('.before') ? T.was : null].filter(Boolean).join(' · ');
  $('viewer-prev').hidden = $('viewer-next').hidden = gallery.length < 2;
}

function paintHeader() {
  const cells = $('top-strip').children;
  const n = { pass: 0, issue: 0, fail: 0, skip: 0, none: 0 };
  order.forEach((id, i) => {
    const s = statusOf(id);
    n[s || 'none']++;
    cells[i].className = 'cell ' + (s || '');
  });
  $('top-count').textContent = `${order.length - n.none} / ${order.length}`;
  $('counts').replaceChildren(...Object.keys(n).filter((k) => n[k]).map((k) =>
    el('span', { class: 'badge tabular ' + k }, `${n[k]} ${T.count[k]}`)));
  for (const sc of scenarios) {
    const done = sc.ids.filter(statusOf).length;
    sc.count.textContent = `${done} / ${sc.ids.length}`;
    sc.root.classList.toggle('complete', done === sc.ids.length);
  }
  if (!finishArmed) $('finish-text').textContent = $('finish').title = T.finish;
}

function paintTheme() {
  const dark = document.documentElement.classList.contains('dark');
  $('theme').querySelector('use').setAttribute('href', dark ? '#i-sun' : '#i-moon');
  $('theme-text').textContent = dark ? T.toLight : T.toDark;
}

function activate(id, scroll = true) {
  if (!id) return;
  notesLast = false;
  // The open step above closes as this one opens: keep the clicked row where it was, so nothing jumps under the mouse.
  const before = els[id].root.getBoundingClientRect().top;
  if (activeId) els[activeId].root.classList.remove('active');
  activeId = id;
  els[id].root.classList.add('active');
  const by = els[id].root.getBoundingClientRect().top - before;
  if (by) window.scrollBy({ top: by, behavior: 'instant' });
  if (scroll) els[id].root.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); // only if it is off the screen, and gliding
  sendPresence();
  paintCursors();
}

function move(delta) {
  const i = order.indexOf(activeId) + delta;
  if (i >= 0 && i < order.length) activate(order[i]);
}

function setStatus(id, s, fromClick) {
  const e = entry(id);
  if (e.status === s) delete e.status;
  else e.status = s;
  paintStep(id);
  changed();
  if (!e.status || fromClick) return;
  if (s === 'pass' || s === 'skip') move(1);
  else els[id].comment.focus();
}
