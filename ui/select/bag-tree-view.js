// The Bag tab's tree (H22, Bag v4): the same nesting as the Edit's preview, from the same text: the Bag written as text (bagText), read back
// (parseBagText) and folded into its owners (bagTree), each row with the stack it shows (or the keepsake), its description and whether the
// head reply changed it. Things that lie together and are alike (the model's `pile`, with the same description and rarity) are one row with
// their count and weight summed (the text has gear so already; here goods in several lots too). Pure.

import { bagText } from '../../modules/inventory/bag-text-serialize.js';
import { parseBagText } from '../../modules/inventory/bag-text-parse.js';
import { weighStacks } from '../../modules/inventory/bag-weigh.js';
import { bagTree } from '../../modules/inventory/bag-tree.js';
import { rarityOfKeepsake } from '../../modules/inventory/try-keepsake.js';
import { stacksLeftAt } from './bag-left-stacks.js';

// `rows` with the alike ones joined into the first of them; a row with no pile (worn, a keepsake) stays its own.
function joined(rows, pileOf) {
  const at = new Map();
  return rows.filter(row => {
    const pile = row.stack ? pileOf.get(row.stack) : undefined;
    if (pile === undefined) return true;
    const key = JSON.stringify([pile, row.desc, row.rarity]);
    const first = at.get(key);
    if (!first) { at.set(key, row); return true; }
    first.qty += row.qty;
    first.weight += row.weight;
    if (first.each !== row.each) first.each = null;
    first.isNew = first.isNew || row.isNew;
    return false;
  });
}

/**
 * `edit` (the inventory.bagEdit answer), `reader` (your name), `newStacks` (the stacks the head reply changed) → `[top]` as bagTree gives
 * them (a place's top with `place`, and when a base is marked `base` and `stacks`), each row with `stack` (or `keep: { person, name }`), `desc`, `isNew`, its `rarity` (null when common), `role`, `where`, `weight` and `each` (what one weighs, null when they differ); null
 * without a model.
 */
export function bagTabTree(edit, { reader = '', newStacks = [] } = {}) {
  if (!edit || !Array.isArray(edit.items)) return null;
  const { text, refs, mounts } = bagText(edit, { reader });
  const parsed = parseBagText(text, { reader, people: edit.people ?? [], mounts, roomy: true });
  const news = new Set((Array.isArray(newStacks) ? newStacks : []).map(String));
  const pileOf = new Map(edit.items.filter(item => item.pile !== undefined).map(item => [item.stack, item.pile]));
  const shape = node => {
    const before = node.rows.length;
    node.rows = joined(node.rows.map(row => {
      const ref = refs[row.line - 1] ?? {};
      // (a keepsake's rarity is the word its description ends with, as the checks read it: H26)
      const kept = ref.keep ? rarityOfKeepsake({ description: row.note }) : null;
      const rarity = row.rarity ?? (kept && kept !== 'common' ? kept : null);
      return { ...row, desc: row.note, rarity, ...(ref.stack ? { stack: ref.stack, isNew: (ref.pile ?? [ref]).some(piece => news.has(piece.stack)) } : {}), ...(ref.keep ? { keep: ref.keep } : {}) };
    }), pileOf);
    // (a group counts the rows it shows, all the way down)
    const under = () => node.subs.reduce((sum, sub) => sum + sub.count, 0);
    const was = under();
    node.subs.forEach(shape);
    node.count -= before - node.rows.length + was - under();
    // (a carrier's own stack, for its bar's Edit)
    if (node.carrier) node.stack = refs[(parsed.carriers.get(node.key)?.line ?? 0) - 1]?.carrier ?? null;
    return node;
  };
  // (with a base marked, each place's top also carries the stacks Remove all takes: `stacks`)
  return bagTree(parsed, { reader, people: edit.people ?? [], here: edit.here ?? '', weigh: weighStacks(edit.items, refs) }).map(shape).map(top => (top.base === undefined ? top : { ...top, stacks: stacksLeftAt(edit, top) }));
}
