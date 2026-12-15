// Tooltips: a short hint on hover or keyboard focus for anything with data-tip, placed by Floating UI.
// A title anywhere on the page, set now or later, turns into data-tip, so the browser's slow native tooltip never shows;
// an icon-only button keeps the hint as its aria-label, a button with text gets it as aria-description.
'use strict';

const tooltip = (() => {
  const FUI = window.FloatingUIDOM;
  const DELAY = 400, WARM = 300; // a second hint right after the first one shows at once, as in a toolbar
  const node = el('div', { class: 'tip', role: 'tooltip', id: 'bugless-tip' });
  const popover = typeof node.showPopover === 'function';
  if (popover) node.setAttribute('popover', 'manual'); // the top layer: above an open modal dialog too
  else node.hidden = true;
  const labelled = new WeakSet(); // aria-labels this file set, so it may update them
  let target = null, shown = false, timer = 0, lastHide = 0;

  function adopt(e) {
    if (!(e instanceof HTMLElement) || e.tagName === 'IFRAME' || e.tagName === 'ABBR') return;
    const t = e.getAttribute('title');
    if (t == null) return;
    e.removeAttribute('title');
    const text = (e.innerText ?? e.textContent).replace(/\s+/g, ' ').trim(); // the words on screen: a label hidden by CSS doesn't count
    const hint = t.trim();
    if (!hint || hint === text) delete e.dataset.tip; // the same words as the button: nothing to add
    else e.dataset.tip = hint;
    if (hint && !text) {
      if (!e.hasAttribute('aria-label') || labelled.has(e)) (e.setAttribute('aria-label', hint), labelled.add(e));
    } else {
      if (labelled.has(e)) (e.removeAttribute('aria-label'), labelled.delete(e)); // it has words of its own now
      if (hint && hint !== text) e.setAttribute('aria-description', hint); else e.removeAttribute('aria-description');
    }
    if (e === target && shown) (e.dataset.tip ? render() : hide());
  }
  function adoptAll(root) {
    if (root.nodeType !== 1) return;
    adopt(root);
    for (const e of root.querySelectorAll('[title]')) adopt(e);
  }

  function render() {
    if (!target || !target.isConnected || !target.dataset.tip) return hide();
    node.textContent = target.dataset.tip;
    if (popover) { if (node.matches(':popover-open')) node.hidePopover(); node.showPopover(); } // re-show: on top of a dialog opened since
    else { if (node.parentNode !== document.body) document.body.append(node); node.hidden = false; }
    shown = true;
    target.setAttribute('aria-describedby', node.id);
    const at = target;
    const place = ({ x, y, placement }) => { if (at === target) (Object.assign(node.style, { left: x + 'px', top: y + 'px' }), node.dataset.side = placement.split('-')[0]); };
    if (FUI) FUI.computePosition(target, node, { placement: 'top', strategy: 'fixed', middleware: [FUI.offset(6), FUI.flip(), FUI.shift({ padding: 8 })] }).then(place);
    else { const r = target.getBoundingClientRect(); place({ x: r.left, y: r.bottom + 6, placement: 'bottom' }); }
  }
  function show(e) {
    if (e === target && (shown || timer)) return;
    hide(true);
    target = e;
    timer = setTimeout(() => { timer = 0; render(); }, Date.now() - lastHide < WARM ? 0 : DELAY);
  }
  function hide(quiet) {
    clearTimeout(timer); timer = 0;
    if (target && target.getAttribute('aria-describedby') === node.id) target.removeAttribute('aria-describedby');
    if (shown) {
      if (popover) { if (node.matches(':popover-open')) node.hidePopover(); } else node.hidden = true;
      if (!quiet) lastHide = Date.now();
    }
    shown = false; target = null;
  }

  function start() {
    if (popover) document.body.append(node);
    adoptAll(document.body);
    new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'attributes') adopt(r.target);
        else for (const n of r.addedNodes) adoptAll(n);
      }
      if (target && !target.isConnected) hide();
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });

    document.addEventListener('pointerover', (ev) => {
      if (ev.pointerType === 'touch') return;
      const e = ev.target.closest && ev.target.closest('[data-tip]');
      if (e) show(e); else if (target) hide();
    }, true);
    document.addEventListener('pointerout', (ev) => {
      if (target && !(ev.relatedTarget && target.contains(ev.relatedTarget))) hide();
    }, true);
    document.addEventListener('focusin', (ev) => {
      const e = ev.target.closest && ev.target.closest('[data-tip]');
      if (e && e.matches(':focus-visible')) show(e);
    });
    document.addEventListener('focusout', () => target && hide());
    document.addEventListener('pointerdown', () => target && hide(true), true);
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && target) hide(true); }, true);
    document.addEventListener('scroll', () => target && hide(true), { capture: true, passive: true });
    addEventListener('blur', () => target && hide(true));
  }
  // After the other scripts: by then buttons have their words, so an icon-only button is told apart from one with text.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  return { hide };
})();
