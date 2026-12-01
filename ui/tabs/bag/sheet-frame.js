// The Bag's bottom sheet frame (dim backdrop, grab bar, title, close button) that the item, asset, money and prices sheets sit in; styles in ui/css/bag.css.
import { h } from '../../kit/dom.js';
import { tabTrap } from '../../kit/trap.js';

/**
 * Opens the sheet frame (dim backdrop, grab bar, title, close button) and returns `{ body, subtitle, close }`.
 * Escape and the backdrop close it; Tab stays inside it (it is aria-modal); the back-stack gets one `sheet` entry; focus returns to the opener.
 */
export function openSheet(ctx = {}, { title = '', subtitle = '', tone = null } = {}) {
  const doc = ctx.doc ?? globalThis.document;
  const opener = doc.activeElement ?? null;
  const sub = h('div', { class: 'ps-s' }, subtitle);
  const body = h('div', { class: 'ps-body' });
  const closeBtn = h('button', { type: 'button', class: 'ps-x', 'aria-label': 'Close', dataset: { close: '1' } }, '×');
  const sheet = h(
    'div',
    { class: ['pty-sheet', tone], role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('span', { class: 'grab' }),
    h('div', { class: 'ps-h' }, h('div', null, h('div', { class: 'ps-n' }, title), sub), closeBtn),
    body,
  );
  const overlay = h('div', { class: 'pty-ov', dataset: { sheet: 'bag' } }, sheet);
  const host = ctx.sheetHost ?? doc.querySelector?.('.su-layer .su-root') ?? doc.querySelector?.('.su-root') ?? doc.body; // (the window's root first: a tab drawn in the chat wears the class too)
  let release = null;
  let open = true;

  function close() {
    if (!open) return false;
    open = false;
    release?.();
    overlay.remove();
    opener?.focus?.();
    return true;
  }
  overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
  closeBtn.addEventListener('click', close);
  overlay.addEventListener('keydown', tabTrap(sheet, { doc, isOn: () => open }));
  host.appendChild(overlay);
  release = ctx.backStack?.push({ id: 'bag-sheet', layer: 'sheet', close: () => { open = false; overlay.remove(); opener?.focus?.(); } }) ?? null;
  closeBtn.focus();
  return { body, close, subtitle: text => { sub.textContent = text; } };
}
