// How a root of the Bag's text is written and told apart (bag-text-roots.js reads them): its levels ("Inventory > Ys", "Inventory > Ys > Equipment",
// "Place > place"), a key that is the same for two roots that are the same group, and whose its things are. Pure.

const low = text => String(text ?? '').toLowerCase();

/**
 * A root's levels as the text writes them (`reader` names the reader's group; 'You' when there is none or when one of `people`, the travellers,
 * has that name).
 */
export function rootLevels(root, reader = '', people = []) {
  const you = reader && !people.some(row => low(row.name) === low(reader)) ? reader : 'You';
  if (root.kind === 'asset') return root.person ? ['Place', root.place, root.person.name] : ['Place', root.place];
  const who = root.kind === 'keep' ? root.person.name : you;
  return root.kind === 'worn' || (root.kind === 'keep' && !root.inventory) ? ['Inventory', who, 'Equipment'] : ['Inventory', who];
}

/** A key that is the same for two roots that are the same place (names compared without case). */
export function rootKey(root) {
  if (root.kind === 'keep') return `keep:${root.person.id}${root.inventory ? ':inventory' : ''}`;
  if (root.kind === 'asset') return `asset:${low(root.place)}${root.person ? `:${root.person.id}` : ''}`;
  return root.kind;
}

/** Whose a root's things are: 'party' (your Inventory and Equipment), a person's ID, `asset:<place>` or (a companion's things at it) `asset:<place>:<their ID>`. */
export const ownerKey = root => (root.kind === 'keep' ? root.person.id : root.kind === 'asset' ? rootKey(root) : 'party');

/**
 * A name as the Bag stores it: the first level under a person ("Equipment (2)": Equipment is what they wear, so a bag or category of that name is
 * written with "(2)") or under a place ("Ys (2)": a level named like a traveller there is that person's group) read back without the "(2)".
 */
export function plainName(name, root, people = []) {
  const base = /^(.*\S)\s+\(2\)$/.exec(String(name ?? ''))?.[1];
  if (!base) return name;
  const reserved = root.kind === 'asset' ? !root.person && people.some(row => low(row.name) === low(base)) : low(base) === 'equipment';
  return reserved ? base : name;
}
