// One item row of the Bag table: name (with its rarity tag, and "armour" or "shield" for what the game reads as such: H26), quantity, weight and
// description on a thin line. The Bag is edited in one place, its Edit (the Bag text): a row opens nothing (owner, 3 Dec), unless a caller
// still gives ctx.onOpen(row), when its name is a button that calls it; a row has no buttons of its own.
import { h } from '../../kit/dom.js';
import { weightCell } from './weight-cell.js';
import { gearTags } from './gear-tags.js';

/** → the row for `row` (stack, name, qty, desc, weight?, each?, rarity?, role?); ctx = { onOpen(row)? }. */
export function bagLine(row, ctx = {}) {
  const name = typeof ctx.onOpen === 'function'
    ? h('button', { type: 'button', class: 'bag-open', 'aria-label': `Details of ${row.name}`, onClick: () => ctx.onOpen(row) }, row.name)
    : h('span', { class: 'bag-label' }, row.name);
  // (a stack the head reply changed has a green edge, as the mock's new rows do)
  return h('div', { class: row.isNew ? 'bag-row bag-new' : 'bag-row', role: 'row', dataset: { stack: row.stack } },
    h('span', { class: 'bag-name', role: 'cell' }, name, gearTags(row)),
    h('span', { class: 'bag-qty', role: 'cell' }, String(row.qty)),
    weightCell(row),
    h('span', { class: 'bag-desc', role: 'cell' }, row.desc));
}
