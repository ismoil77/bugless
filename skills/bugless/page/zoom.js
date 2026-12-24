// Zoom of the opened picture: wheel or pinch at the pointer, a click for close-up and back, drag to move, the buttons and + − 0.
// `onChange(scale)` gets 1 when the whole picture fits, null when there is no picture (a video has its own controls).
function pictureZoom(stage, onChange) {
  let img = null, scale = 1, x = 0, y = 0, moved = false;
  const fingers = new Map(); // pointerId -> { x, y }
  const ready = () => !!img && img.offsetWidth > 0;
  const maxScale = () => Math.max(6, (3 * img.naturalWidth) / img.offsetWidth);
  function apply() {
    if (!ready()) return;
    // The picture's edge can come a little inside the frame, never leave it empty.
    const room = (size, frame) => (size * scale > frame ? (size * scale - frame) / 2 + 24 : 0);
    const rx = room(img.offsetWidth, stage.clientWidth), ry = room(img.offsetHeight, stage.clientHeight);
    x = Math.max(-rx, Math.min(rx, x));
    y = Math.max(-ry, Math.min(ry, y));
    img.style.transform = scale === 1 ? '' : `translate(${x}px, ${y}px) scale(${scale})`;
    img.style.cursor = scale === 1 ? 'zoom-in' : 'grab';
    onChange(scale);
  }
  // The point of the picture under (px, py) stays there.
  function zoomTo(next, px, py) {
    if (!ready()) return;
    const box = img.getBoundingClientRect(), frame = stage.getBoundingClientRect();
    px ??= frame.left + frame.width / 2;
    py ??= frame.top + frame.height / 2;
    next = Math.max(1, Math.min(maxScale(), next));
    if (next < 1.01) next = 1;
    const k = next / scale;
    x += (px - box.left - box.width / 2) * (1 - k);
    y += (py - box.top - box.height / 2) * (1 - k);
    scale = next;
    if (scale === 1) x = y = 0;
    apply();
  }
  const spread = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  stage.addEventListener('wheel', (e) => {
    if (!img) return;
    e.preventDefault();
    const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    zoomTo(scale * Math.exp(-Math.max(-200, Math.min(200, dy)) * (e.ctrlKey ? 0.01 : 0.002)), e.clientX, e.clientY);
  }, { passive: false });
  stage.addEventListener('pointerdown', (e) => {
    if (!img || e.button || (e.target !== img && !fingers.size)) return;
    if (!fingers.size) moved = false;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    img.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    const was = fingers.get(e.pointerId);
    if (!was || !img) return;
    const now = { x: e.clientX, y: e.clientY };
    if (fingers.size === 1) {
      if (!moved && Math.hypot(now.x - was.x, now.y - was.y) < 4) return; // a click with a shaky hand
      moved = true;
      fingers.set(e.pointerId, now);
      if (scale === 1) return;
      x += now.x - was.x;
      y += now.y - was.y;
      return apply();
    }
    moved = true;
    const a = spread();
    fingers.set(e.pointerId, now);
    const b = spread();
    x += b.x - a.x;
    y += b.y - a.y;
    zoomTo((scale * b.d) / a.d, b.x, b.y);
  });
  for (const type of ['pointerup', 'pointercancel']) stage.addEventListener(type, (e) => fingers.delete(e.pointerId));
  stage.addEventListener('click', (e) => {
    if (!img || e.target !== img || moved) return;
    if (scale > 1) zoomTo(1);
    else zoomTo(Math.max(2.5, img.naturalWidth / img.offsetWidth), e.clientX, e.clientY);
  });
  addEventListener('resize', apply);
  return {
    show(node) { // an <img> just put on the stage, or null
      fingers.clear();
      [img, scale, x, y, moved] = [node, 1, 0, 0, false];
      if (img) (img.draggable = false), (img.style.cursor = 'zoom-in');
      onChange(img ? 1 : null);
    },
    by: (k) => zoomTo(scale * k),
    reset: () => zoomTo(1),
    key(e) { // true when the key was a zoom one
      if (!img || e.ctrlKey || e.metaKey || e.altKey) return false;
      if (e.key === '+' || e.key === '=') zoomTo(scale * 1.5);
      else if (e.key === '-' || e.key === '_') zoomTo(scale / 1.5);
      else if (e.key === '0') zoomTo(1);
      else return false;
      e.preventDefault();
      return true;
    },
  };
}
