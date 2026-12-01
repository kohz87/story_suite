// Builds one folding block of the Journal (a details element with its title and count); its open state is kept through onToggle.
import { h } from '../../kit/dom.js';

/** Folding block: { title, count, open, body (an element or a list of them), onToggle(open: boolean) }. The summary always shows title and count. */
export function foldBlock({ title, count = null, open = true, body = [], onToggle = null, key = null } = {}) {
  const details = h('details', { class: 'jnl-fold', open: open ? true : null, dataset: { fold: key ?? title } },
    h('summary', null, h('span', { class: 'jnl-fold-title' }, title), count === null ? null : h('small', { class: 'jnl-fold-count' }, String(count))),
    h('div', { class: 'jnl-fold-body' }, body));
  if (onToggle) details.addEventListener('toggle', () => onToggle(details.open === true));
  return details;
}
