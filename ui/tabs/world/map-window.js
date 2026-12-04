// Opens the World map in a floating window: the game screen's frame over the same box (the suite's window on a desktop, the phone screen on a phone), with the map and the Route box inside.
import { h } from '../../kit/dom.js';
import { tabTrap } from '../../kit/trap.js';
import { park } from '../../kit/park.js';

const find = (doc, selector) => doc.querySelector?.(selector) ?? null;

/**
 * Opens the window with `parts` (the map's frame and the Route box, in order) moved into it; each part goes back to its place when the window closes, so the map
 * keeps its zoom and position. ctx = { doc, host (default: the suite's window), lift? (→ { host, done() }, as kit/edit-window.js), backStack, title (default 'Map'), onClose() }.
 * Escape and the close button close it (the back-stack too); focus goes back to the button that opened it. Returns { el, close(), isOpen() }; close is safe to repeat.
 */
export function openMapWindow(parts = [], ctx = {}) {
  const doc = ctx.doc ?? globalThis.document;
  const opener = doc.activeElement ?? null;
  // (a reply card's tab gives `lift`: the window floats in the suite's layer, opened for it, and the layer goes when the window does)
  const lifted = ctx.lift?.() ?? null;
  const host = ctx.host ?? lifted?.host ?? find(doc, '.su-layer .su-root') ?? find(doc, '.su-root') ?? doc.body;
  const title = ctx.title ?? 'Map';
  const moved = parts.filter(Boolean);
  const parked = park(moved);
  let open = true;
  let release = null;
  let unwatch = null;

  const closeButton = h('button', { type: 'button', class: 'gx', dataset: { act: 'close' }, 'aria-label': 'Close the map', onClick: () => close() }, '✕');
  const top = h('header', { class: 'gtop' }, h('span', { class: 'gnames' }, h('b', { class: 'gtitle' }, title)), closeButton);
  const body = h('div', { class: 'gbody map-window-body', tabindex: '-1' }, moved);
  const el = h('div', { class: 'gframe map-window', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, dataset: { window: 'map' } }, top, body);

  // Closing puts the parts back, removes the window, and gives focus back when it was in the window (or nowhere).
  function close(fromStack = false) {
    if (!open) return false;
    open = false;
    const active = doc.activeElement ?? null;
    const mine = !active || active === doc.body || el.contains?.(active) === true;
    if (!fromStack) release?.();
    release = null;
    unwatch?.();
    parked.restore();
    el.remove();
    if (mine) opener?.focus?.();
    ctx.onClose?.();
    lifted?.done?.();
    return true;
  }

  const keep = tabTrap(el, { doc, isOn: () => open });
  el.addEventListener('keydown', event => {
    // With a back stack, Escape is left to it (a place sheet inside the window closes first); without one, an Escape from inside a sheet is left alone.
    if (event.key === 'Escape') {
      if (ctx.backStack || event.target?.closest?.('.wov')) return;
      event.preventDefault?.();
      close();
      return;
    }
    keep(event);
  });
  host.appendChild(el);
  release = ctx.backStack?.push({ id: 'map-window', layer: 'sheet', close: () => close(true) }) ?? null;
  // The suite closing (a click on the dim) takes the window with it.
  const layer = el.closest?.('.su-layer') ?? null;
  const Observer = globalThis.MutationObserver;
  if (layer && typeof Observer === 'function') {
    const watch = new Observer(() => { if (layer.getAttribute('data-state') === 'closed') { watch.disconnect(); close(); } });
    watch.observe(layer, { attributes: true, attributeFilter: ['data-state'] });
    unwatch = () => watch.disconnect();
  }
  closeButton.focus?.();
  return { el, close: () => close(), isOpen: () => open };
}
