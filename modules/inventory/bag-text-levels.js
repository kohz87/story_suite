// The levels of a Bag text header below its root (H22, Bag v4): which are carriers and which are categories. A level is a carrier while no
// category is above it and it has the header's number (the last level), or a header elsewhere gives it one, or the Bag already has it there,
// or its name is a known bag or mount (carrier-names.js); every level after the first category is a category. Up to three category levels
// (more fold into the third, as Inventory Block did). Pure.

import { BAG_PATH_DEPTH, BAG_SEGMENT_MAX } from './bag-path.js';
import { knownCarrier } from './carrier-names.js';

const low = text => String(text ?? '').toLowerCase();
const STORE = /\b(?:bag|pack|backpack|satchel|sack|pouch|haversack|knapsack|rucksack|quiver|chest|box|crate|barrel|trunk|case|basket|coffer|strongbox|purse)s?\b/i;

// A carrier's key: whose it is (ownerKey) and the names of the carriers down to it, without case.
const carrierKey = (owner, names) => [owner, ...names.map(low)].join('\u0003');

// The levels below the root as a path: the fourth level and the ones after it join the third.
function pathOf(levels) {
  if (levels.length <= BAG_PATH_DEPTH) return levels;
  return [...levels.slice(0, BAG_PATH_DEPTH - 1), levels.slice(BAG_PATH_DEPTH - 1).join(' / ')];
}

/**
 * The levels `below` a root of `owner` → `{ chain: [{ key, name }], path, numbered }`: the carriers from the outermost, then the category
 * path; `numbered` is true when the header's `number` belongs to the last carrier. `isCarrier(key)` answers whether a key is a carrier
 * another header or the Bag gives; `isMount(name)` whether a level names a story mount (bag-text-mounts.js).
 */
export function levelsOf(owner, below, number, isCarrier, isMount = () => false) {
  const chain = [];
  const path = [];
  below.forEach((name, n) => {
    const key = carrierKey(owner, [...chain.map(row => row.name), name]);
    const last = n === below.length - 1;
    if (!path.length && ((last && number !== null) || isCarrier(key) || knownCarrier(name) || isMount(name))) chain.push({ key, name });
    else path.push(name);
  });
  const numbered = number !== null && below.length > 0 && !path.length;
  return { chain, path: pathOf(path), numbered };
}

/** Whether a category path holds a level that is too long: the error, or ''. */
export const pathError = path => (path.some(level => [...level].length > BAG_SEGMENT_MAX) ? `each level of a group is 1 to ${BAG_SEGMENT_MAX} characters.` : '');

/**
 * The kind of a new carrier: a known name's, else a bag inside another carrier, under the old Carried or when its name says it stores things, and a
 * mount or cart right under a person or a place otherwise.
 */
export function kindOfNew(name, rootKind, inside) {
  const known = knownCarrier(name);
  if (known) return known.kind;
  if (inside || rootKind === 'carried' || STORE.test(String(name))) return 'bag';
  return rootKind === 'asset' ? 'bag' : 'mount';
}
