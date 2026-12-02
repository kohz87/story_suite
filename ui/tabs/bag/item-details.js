// An item's details (H26, one editing place): read-only, what the game reads from it: its name with its tags, its rarity, armour or shield,
// its condition, its note and where it is. The Bag is changed only in its Edit (the Bag text), which the window's one button opens.
// Styles: ui/css/bag-table.css (.bag-info).
import { h } from '../../kit/dom.js';
import { gearTags } from './gear-tags.js';

const ROLE = Object.freeze({ armour: 'Armour: a hit lands one wound step lighter', shield: 'Shield: turns one hit a fight' });
const COND = Object.freeze({ good: 'Good', worn: 'Worn', torn: 'Torn', broken: 'Broken' });
const cap = text => text[0].toUpperCase() + text.slice(1);

/**
 * → the details' body for `row` (a Bag tab row: name, qty, desc, rarity, role, where, keep?) and `item` (the Bag's item for its stack, for
 * its condition; null for a keepsake).
 */
export function itemDetails(row, item = null) {
  const pair = (label, value) => [h('dt', null, label), h('dd', null, value)];
  const cond = COND[item?.cond] ?? null;
  return h('div', { class: 'bag-info', dataset: { sheet: 'item' } },
    h('p', { class: 'bag-info-name' }, h('span', null, row.name), row.qty > 1 ? h('span', { class: 'bag-info-qty' }, `×${row.qty}`) : null, gearTags(row)),
    h('dl', { class: 'bag-info-kv' },
      pair('Rarity', cap(row.rarity ?? 'common')),
      row.role ? pair('Reads as', ROLE[row.role]) : [],
      cond ? pair('Condition', cond) : [],
      pair('Note', row.desc?.trim() || 'None'),
      row.where ? pair('Where', row.where) : []));
}
