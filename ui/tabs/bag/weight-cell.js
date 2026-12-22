// A row's Weight in the Bag's table and the Edit's preview: what the line weighs in all, with "6 each" small beneath when it is more than one of
// something that weighs. Empty for what has no weight (the worn words). Styles: ui/css/bag-table.css.
import { h } from '../../kit/dom.js';

/** → the cell for `row` ({ qty, weight?, each? }; `each` null when its pieces weigh differently). */
export function weightCell(row) {
  const known = Number.isSafeInteger(row.weight);
  return h('span', { class: 'bag-weight', role: 'cell' }, known ? String(row.weight) : '',
    known && row.qty > 1 && row.each > 0 ? [' ', h('small', null, `${row.each} each`)] : null);
}
