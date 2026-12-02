// The frame of the Skills Edit window: the game screen's own frame (a header with the title and ✕, one scrolling body), over the suite window, so
// it has the game screen's size and place (a centred box on a desktop, the whole phone screen on a phone). Styles: ui/css/game.css, skills-edit.css.
import { h } from '../../kit/dom.js';
import { tabTrap } from '../../kit/trap.js';

/**
 * `openEditWindow(ctx, { title })`: ctx = { doc, backStack, sheetHost, onClose() }. → { body, close } (`close` is safe to repeat). Escape (the back-stack) and ✕ close it;
 * Tab stays inside; focus goes back to the opener.
 */
export function openEditWindow(ctx = {}, { title = '' } = {}) {
  const doc = ctx.doc ?? globalThis.document;
  const opener = doc.activeElement ?? null;
  const closeBtn = h('button', { type: 'button', class: 'gx', dataset: { act: 'close' }, 'aria-label': 'Close' }, '✕');
  const body = h('div', { class: 'gbody', tabindex: '-1' });
  const el = h('div', { class: 'gframe gedit', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('header', { class: 'gtop' }, h('span', { class: 'gnames' }, h('b', { class: 'gtitle' }, title)), closeBtn),
    body);
  const host = ctx.sheetHost ?? doc.querySelector?.('.su-layer .su-root') ?? doc.querySelector?.('.su-root') ?? doc.body;
  let release = null;
  let open = true;
  const finish = () => { open = false; el.remove(); opener?.focus?.(); ctx.onClose?.(); };
  function close() {
    if (!open) return false;
    release?.();
    finish();
    return true;
  }
  closeBtn.addEventListener('click', close);
  el.addEventListener('keydown', tabTrap(el, { doc, isOn: () => open }));
  host.appendChild(el);
  release = ctx.backStack?.push({ id: 'skills-edit', layer: 'sheet', close: finish }) ?? null;
  closeBtn.focus?.();
  return { body, close };
}
