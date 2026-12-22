// The screenshot marker: arrows, boxes and pen on a copy of an image.
// Loaded by page.html as a classic script: it shares the global scope with the other page/*.js, in the order listed there.
'use strict';

// --- Screenshot marker: arrows, boxes and pen on a copy of the image; the copy is attached to the step.
const marker = { shapes: [], tool: 'arrow', color: '#e03131', img: null, step: null, drawing: null };
function openMarker(stepId, src) {
  const img = new Image();
  img.onload = () => {
    Object.assign(marker, { img, step: stepId, shapes: [], drawing: null });
    const c = $('marker-canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const tool = (k, label) => el('button', { class: 'chip' + (marker.tool === k ? ' on' : ''), type: 'button', onclick: (e) => {
      marker.tool = k;
      [...e.target.parentNode.querySelectorAll('.chip[data-tool]')].forEach((b) => b.classList.toggle('on', b.dataset.tool === k));
    }, 'data-tool': k }, label);
    const swatch = (col) => el('button', { class: 'swatch' + (marker.color === col ? ' on' : ''), type: 'button', style: 'background:' + col, 'aria-label': col, onclick: (e) => {
      marker.color = col;
      [...e.target.parentNode.querySelectorAll('.swatch')].forEach((b) => b.classList.toggle('on', b === e.target));
    } });
    $('marker-tools').replaceChildren(tool('arrow', T.markArrow), tool('box', T.markBox), tool('pen', T.markPen),
      swatch('#e03131'), swatch('#f59f00'), swatch('#2f9e44'), swatch('#1c7ed6'),
      el('button', { class: 'chip', type: 'button', onclick: () => { marker.shapes.pop(); drawMarker(); } }, T.markUndo),
      el('span', { class: 'spacer' }),
      el('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => $('marker').close() }, T.markCancel),
      el('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: saveMarker }, T.markSave));
    drawMarker();
    $('marker').showModal();
  };
  img.src = src;
}
function drawMarker() {
  const c = $('marker-canvas'), g = c.getContext('2d');
  g.drawImage(marker.img, 0, 0);
  const w = Math.max(3, Math.round(c.width / 300));
  for (const sh of [...marker.shapes, marker.drawing].filter(Boolean)) {
    g.strokeStyle = g.fillStyle = sh.color;
    g.lineWidth = w;
    g.lineCap = g.lineJoin = 'round';
    const [a, b] = [sh.points[0], sh.points[sh.points.length - 1]];
    g.beginPath();
    if (sh.tool === 'box') g.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    else if (sh.tool === 'pen') { sh.points.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke(); }
    else {
      g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      const ang = Math.atan2(b.y - a.y, b.x - a.x), h = w * 5;
      g.beginPath(); g.moveTo(b.x, b.y);
      g.lineTo(b.x - h * Math.cos(ang - .45), b.y - h * Math.sin(ang - .45));
      g.lineTo(b.x - h * Math.cos(ang + .45), b.y - h * Math.sin(ang + .45));
      g.closePath(); g.fill();
    }
  }
}
function markerPoint(e) {
  const c = $('marker-canvas'), r = c.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (c.width / r.width), y: (e.clientY - r.top) * (c.height / r.height) };
}
$('marker-canvas').addEventListener('pointerdown', (e) => {
  e.target.setPointerCapture(e.pointerId);
  marker.drawing = { tool: marker.tool, color: marker.color, points: [markerPoint(e)] };
});
$('marker-canvas').addEventListener('pointermove', (e) => {
  if (!marker.drawing) return;
  const p = markerPoint(e);
  if (marker.drawing.tool === 'pen') marker.drawing.points.push(p); else marker.drawing.points[1] = p;
  drawMarker();
});
$('marker-canvas').addEventListener('pointerup', () => {
  if (marker.drawing && marker.drawing.points.length > 1) marker.shapes.push(marker.drawing);
  marker.drawing = null;
  drawMarker();
});
$('marker-canvas').addEventListener('pointercancel', () => { marker.drawing = null; drawMarker(); }); // the system took the gesture
function saveMarker() {
  $('marker-canvas').toBlob((blob) => {
    if (!blob) return;
    upload(marker.step, new File([blob], 'marked.png', { type: 'image/png' }));
    $('marker').close();
  }, 'image/png');
}
