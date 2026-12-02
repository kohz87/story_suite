// The tags after an item's name in the Bag (H26, the no-slots mock): its rarity when it is not common ("uncommon"), and "armour" or "shield"
// for what the game reads as such. The Bag tab's rows, the Edit's preview and the item's details share them. Styles: ui/css/bag-table.css.
import { h } from '../../kit/dom.js';

/** → the tag spans for `row` ({ rarity?, role? }): none for a common item that is neither armour nor a shield. */
export function gearTags(row = {}) {
  const tags = [];
  if (row.rarity && row.rarity !== 'common') tags.push(h('span', { class: 'bag-gtag gt-rarity', dataset: { rarity: row.rarity } }, row.rarity));
  if (row.role === 'armour' || row.role === 'shield') tags.push(h('span', { class: 'bag-gtag gt-role' }, row.role));
  return tags;
}
