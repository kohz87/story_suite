// Builds one folding box (a details element with a title bar and a count), and reads and keeps its open state on this device.
import { h } from './dom.js';

/**
 * Folding box: { title, count, open, body (an element or a list of them), onToggle(open: boolean), key (data-fold, else the title) }.
 * The summary always shows the title, and the count when one is given.
 */
export function foldBlock({ title, count = null, open = true, body = [], onToggle = null, key = null } = {}) {
  const details = h('details', { class: 'su-fold', open: open ? true : null, dataset: { fold: key ?? title } },
    h('summary', null, h('span', { class: 'su-fold-title' }, title), count === null ? null : h('small', { class: 'su-fold-count' }, String(count))),
    h('div', { class: 'su-fold-body' }, body));
  if (onToggle) details.addEventListener('toggle', () => onToggle(details.open === true));
  return details;
}

/**
 * The saved state of a box as foldBlock options: { open, onToggle }. prefs keeps whether the reader's box differs from closed: getFold(key, folded)
 * answers true for a folded box; without a saved choice the box is as `byDefault`.
 */
export function savedFold(prefs, key, byDefault = true) {
  const open = prefs?.getFold ? !prefs.getFold(key, !byDefault) : byDefault;
  return { open, onToggle: now => prefs?.setFold?.(key, !now) };
}
