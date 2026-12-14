// What you wear in the story's words ("filthy rags") as a row of your Equipment in the Bag tab's tree: it is no item (the story keeps it as your look),
// so it has no stack and no number, and the Bag's Edit does not list it. Pure.

import { ownerKey, rootLevels } from '../../modules/inventory/bag-text-root-names.js';

// ("a patched wool coat" is the equipped "Patched wool coat")
const low = text => String(text ?? '').trim().toLowerCase().replace(/^(?:an?|the|your|my) /, '');
const capital = text => text.charAt(0).toUpperCase() + text.slice(1);
const MINE = { kind: 'carried' };
const group = more => ({ tags: [], count: 0, fresh: false, rows: [], subs: [], ...more });

/** `tree` (bagTabTree's), `wearing` the words ('' for none), `reader` and `people` as the tree was made with → the tree with the row first in your Equipment (made when missing, and your group too); as it is when an equipped item has that name. */
export function withWorn(tree, wearing, { reader = '', people = [] } = {}) {
  const words = String(wearing ?? '').trim();
  if (!Array.isArray(tree) || !words) return tree;
  const key = ownerKey(MINE);
  const top = tree.find(node => node.key === key) ?? group({ key, kind: 'carried', title: rootLevels(MINE, reader, people)[1] });
  const id = `${top.key}${String.fromCharCode(5)}equipment`;   // (bagTree's key of what you wear; a category you named Equipment has another)
  const old = top.subs.find(sub => sub.key === id) ?? group({ key: id, title: 'Equipment', level: 1, carrier: null });
  if (old.rows.some(row => low(row.name) === low(words))) return tree;
  const row = { name: capital(words), qty: '', note: 'worn', desc: 'worn', level: old.level, rarity: null, role: null, where: `${top.title} › Equipment`, isNew: false };
  const equipment = { ...old, count: old.count + 1, rows: [row, ...old.rows] };
  const mine = { ...top, count: top.count + 1, subs: [equipment, ...top.subs.filter(sub => sub !== old)] };
  return tree.includes(top) ? tree.map(node => (node === top ? mine : node)) : [mine, ...tree];
}
