// How a root of the Bag's text is written and told apart (bag-text-roots.js reads them): its levels ("Inventory > Ys", "Inventory > Ys > Equipment",
// "Assets > place"), a key that is the same for two roots that are the same group, and whose its things are. Pure.

const low = text => String(text ?? '').toLowerCase();

/**
 * A root's levels as the text writes them (`reader` names the reader's group; 'You' when there is none or when one of `people`, the travellers,
 * has that name).
 */
export function rootLevels(root, reader = '', people = []) {
  const you = reader && !people.some(row => low(row.name) === low(reader)) ? reader : 'You';
  if (root.kind === 'asset') return ['Assets', root.place];
  const who = root.kind === 'keep' ? root.person.name : you;
  return root.kind === 'worn' || (root.kind === 'keep' && !root.inventory) ? ['Inventory', who, 'Equipment'] : ['Inventory', who];
}

/** A key that is the same for two roots that are the same place (names compared without case). */
export function rootKey(root) {
  if (root.kind === 'keep') return `keep:${root.person.id}${root.inventory ? ':inventory' : ''}`;
  if (root.kind === 'asset') return `asset:${low(root.place)}`;
  return root.kind;
}

/** Whose a root's things are: 'party' (your Inventory and Equipment), a person's ID, or `asset:<place>`. */
export const ownerKey = root => (root.kind === 'keep' ? root.person.id : root.kind === 'asset' ? rootKey(root) : 'party');
