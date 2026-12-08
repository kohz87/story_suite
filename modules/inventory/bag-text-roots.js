// Where a group of the Bag's text is (H20; H22 Bag v4; the Bag grouped by person): the header's first levels name the root, the rest are below
// it (carriers and categories: bag-text-levels.js). The roots: "Inventory > person" (what they carry: a number is their limit), "Inventory >
// person > Equipment" (what they wear or wield, a companion's keepsakes) and "Place > place" (a place you own, or where things were left; "Assets" is the old word, still read). Still
// read: "Carried" (your Inventory), "Equipment > person" and "Belongings > person" (their Equipment, with the person's limit on it). The old roots
// "In <bag>" and "Left at > <place>" are refused with a line error that says what to write now. Pure.

import { mountCarry } from './carrier-names.js';

const low = text => String(text ?? '').toLowerCase();
const ROOTS = 'roots: Inventory > person (> Equipment: what they wear or wield), Place > place.';

// The roots' error, with a mount's example when the header looks like one ("[Mounts > Grey mule | 50]").
function rootsError(levels, number, people) {
  const named = levels.slice(1).find(level => mountCarry(level) !== null) ?? (/^(mounts?|stables?|animals?|horses?)$/.test(low(levels[0])) ? levels[1] : null);
  if (!named) return ROOTS;
  const who = people[0]?.name ?? 'You';
  return `${ROOTS} A mount goes under whoever has it, like [Inventory > ${who} > ${named} | ${number ?? mountCarry(named) ?? 40}].`;
}

// Whose a person level is: the reader (their name, or You; a traveller who shares your name is theirs, and you are then You) or a traveller.
function whoIs(name, reader, people) {
  const person = people.find(row => low(row.name) === low(name));
  if (low(name) === 'you' || (reader && low(name) === low(reader) && !person)) return { reader: true };
  return person ? { person: { id: person.id, name: person.name } } : null;
}

/**
 * Reads a header's levels → `{ root, below }` or `{ error }`. `root` is `{ kind: 'carried' }` (your Inventory; `legacy` when written "Carried"),
 * `{ kind: 'worn' }` (what you wear), `{ kind: 'keep', person: { id, name } }` (a companion's Equipment, their keepsakes; `inventory` when it is
 * their Inventory, what they own) or `{ kind: 'asset', place }` (`person` when it is a companion's things there: [Place > place > Ys]); a `sub` root is an Equipment written under the person's Inventory (it has no
 * number); `below` the levels under it. `ctx` = `{ reader, people: [{ id, name }] }`; `number` is the header's number (for the example of an error).
 */
export function rootOf(levels, { reader = '', people = [] } = {}, number = null) {
  const [first = '', second, ...rest] = levels;
  const head = low(first);
  if (head === 'carried') return { root: { kind: 'carried', legacy: true }, below: levels.slice(1) };
  if (head === 'inventory' || head === 'equipment' || head === 'belongings') {
    if (!second) return { error: `say whose: [${first} > You] or [${first} > a name].` };
    const who = whoIs(second, reader, people);
    if (!who) return { error: `no one called ${second} travels with you.` };
    const equipment = head !== 'inventory' || low(rest[0]) === 'equipment';
    const below = head === 'inventory' ? rest.slice(equipment ? 1 : 0) : rest;
    const sub = equipment && head === 'inventory' ? { sub: true } : {};
    if (who.reader) return { root: equipment ? { kind: 'worn', ...sub } : { kind: 'carried' }, below };
    return { root: { kind: 'keep', person: who.person, ...(equipment ? sub : { inventory: true }) }, below };
  }
  if (head === 'place' || head === 'assets') {
    if (!second) return { error: 'say where: [Place > a place].' };
    // (a level under a place that names a companion travelling with you is that person's group there, not a category)
    // (only under Place: under the old word Assets such a level was always a category of yours, so old text keeps meaning what it did)
    const who = head === 'place' && rest.length ? whoIs(rest[0], '', people) : null;
    if (who?.person) return { root: { kind: 'asset', place: second, person: who.person }, below: rest.slice(1) };
    return { root: { kind: 'asset', place: second }, below: rest };
  }
  if (head.startsWith('in ') && first.slice(3).trim()) {
    const bag = first.slice(3).trim();
    const below = levels.length > 1 ? ` and [Inventory > You > ${[bag, ...levels.slice(1)].join(' > ')}]` : '';
    return { error: `"In ${bag}" is gone: a bag is a group under whoever carries it now, like [Inventory > You > ${bag} | 10]${below}.` };
  }
  if (head === 'left at') return { error: `"Left at" is Place now: write [Place > ${[second ?? 'a place', ...rest].join(' > ')}].` };
  return { error: rootsError(levels, number, people) };
}

/** Whether a root's header with no level below it takes a number: a person's limit (their Inventory, or the old Equipment header). */
export const takesLimit = root => !root.sub && (root.kind === 'carried' ? !root.legacy : root.kind === 'worn' || root.kind === 'keep');
