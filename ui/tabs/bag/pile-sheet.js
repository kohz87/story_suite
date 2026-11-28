// Builds the sheet of an item the Bag shows as one tile though it is kept as several piles (each story line brought its own note): the total, and a row per pile that opens its own item sheet.
import { h } from '../../kit/dom.js';
import { itemTile, KIND_LABEL } from './item-grid.js';

/** Builds the pile sheet; ctx = { rpg, onItem(item) }: a row opens that pile's item sheet (use, edit, drop act on one pile). */
export function pileSheet(piles, ctx = {}) {
  const [first] = piles;
  const total = piles.reduce((sum, one) => sum + one.qty, 0);
  return h('div', { class: 'bag-sheet', dataset: { sheet: 'pile' } },
    h('div', { class: 'dh' }, itemTile({ ...first, qty: total }, Boolean(ctx.rpg), 'sm'), h('div', null,
      h('div', { class: 'dn' }, first.name),
      h('div', { class: 'chips' }, h('span', { class: 'lvl2' }, KIND_LABEL[first.kind]), h('span', { class: 'lvl2' }, `×${total}`)))),
    h('p', { class: 'fine' }, `Kept as ${piles.length} piles, each with its own note. Open one to use, edit or drop it.`),
    h('div', { class: 'piles' }, piles.map(one => h('button', { type: 'button', class: 'pile', dataset: { stack: one.stack }, onClick: () => ctx.onItem?.(one) },
      h('b', null, `×${one.qty}`), h('span', null, one.desc || 'No note'), h('i', null, '›')))),
  );
}
