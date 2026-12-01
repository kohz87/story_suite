// Opens the shared bottom sheet (dim backdrop, grab bar, optional title row) that closes by backdrop, Escape or its close button.
import { h } from './dom.js';
import { tabTrap } from './trap.js';

/**
 * Opens a sheet and returns `{ el, body, close }`; ctx = { doc, backStack, sheetHost }.
 * Options: `title` (header row with a × button; leave empty when the content has its own header), `label` (aria-label), `id` (back-stack id).
 * It takes the focus (its × button, or the panel when it has none); closing is safe to repeat; the back-stack gets one `sheet` entry and focus returns to the opener.
 */
export function openSheet(ctx = {}, { title = '', label = null, id = 'sheet', onClose = null } = {}) {
  const doc = ctx.doc ?? globalThis.document;
  const opener = doc.activeElement ?? null;
  const body = h('div', { class: 'sh-body' });
  const closeBtn = title
    ? h('button', { type: 'button', class: 'x sh-x', 'aria-label': 'Close' }, '×')
    : null;
  const panel = h(
    'div',
    // (with no close button the panel itself takes the focus, so Tab starts, and stays, inside it)
    { class: 'sh-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': label ?? (title || 'Sheet'), tabindex: title ? null : '-1' },
    h('span', { class: 'grab' }),
    title ? h('div', { class: 'sh-h' }, h('h3', null, title), closeBtn) : null,
    body,
  );
  const el = h('div', { class: 'sh-ov', dataset: { sheet: id } }, panel);
  const host = ctx.sheetHost ?? doc.querySelector?.('.su-layer .su-root') ?? doc.querySelector?.('.su-root') ?? doc.body; // (the window's root first: a tab drawn in the chat wears the class too)
  let release = null;
  let open = true;

  // (focus goes back to the opener only when it was in this sheet or nowhere: a window opened over this one has it now, and keeps it)
  function finish() {
    open = false;
    const active = doc.activeElement ?? null;
    const mine = !active || active === doc.body || el.contains?.(active) === true;
    el.remove();
    if (mine) opener?.focus?.();
    onClose?.();
  }
  // Tab stays inside the sheet (it is aria-modal): from the last control it goes to the first, from the first with Shift to the last.
  const keep = tabTrap(panel, { doc, isOn: () => open });
  function close() {
    if (!open) return false;
    release?.();
    finish();
    return true;
  }

  el.addEventListener('click', event => { if (event.target === el) close(); });
  closeBtn?.addEventListener('click', close);
  el.addEventListener('keydown', keep);
  host.appendChild(el);
  release = ctx.backStack?.push({ id, layer: 'sheet', close: () => { finish(); } }) ?? null;
  (closeBtn ?? panel).focus?.();
  return { el, body, close };
}
