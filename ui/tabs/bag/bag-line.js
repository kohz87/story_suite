// One item row of the Bag table: name (with its rarity tag, and "armour" or "shield" for what the game reads as such: H26), quantity and
// description on a thin line. The Bag is edited in one place, its Edit (the Bag text): tapping a row opens the item's details, read-only
// (ctx.onOpen(row)); a row has no buttons of its own.
import { h } from '../../kit/dom.js';
import { gearTags } from './gear-tags.js';

/** → the row for `row` (stack, name, qty, desc, rarity?, role?); ctx = { onOpen(row) }. */
export function bagLine(row, ctx = {}) {
  const open = h('button', { type: 'button', class: 'bag-open', 'aria-label': `Details of ${row.name}`, onClick: () => ctx.onOpen?.(row) }, row.name);
  // (a stack the head reply changed has a green edge, as the mock's new rows do)
  return h('div', { class: row.isNew ? 'bag-row bag-new' : 'bag-row', role: 'row', dataset: { stack: row.stack } },
    h('span', { class: 'bag-name', role: 'cell' }, open, gearTags(row)),
    h('span', { class: 'bag-qty', role: 'cell' }, String(row.qty)),
    h('span', { class: 'bag-desc', role: 'cell' }, row.desc));
}
