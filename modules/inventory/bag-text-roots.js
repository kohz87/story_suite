// Where a group of the Bag's text is (H20; H22 Bag v4): the header's first levels name the root, the rest are below it (carriers and
// categories: bag-text-levels.js). The roots: "Carried" (what you carry loose), "Equipment > <person>" or "Belongings > <person>" (you, or
// someone travelling with you) and "Assets > <place>" (a place you own, or where things were left). The old roots "In <bag>" and "Left at >
// <place>" are refused with a line error that says what to write now. Pure.

import { mountCarry } from './carrier-names.js';

const low = text => String(text ?? '').toLowerCase();
const ROOTS = 'a group starts with Carried, Equipment (or Belongings) > person, or Assets > place.';

// The roots' error, with a mount's example when the header looks like one ("[Mounts > Grey mule | 50]").
function rootsError(levels, number, people) {
  const named = levels.slice(1).find(level => mountCarry(level) !== null) ?? (/^(mounts?|stables?|animals?|horses?)$/.test(low(levels[0])) ? levels[1] : null);
  if (!named) return ROOTS;
  const who = people[0]?.name ?? 'You';
  return `${ROOTS} A mount goes under whoever has it, like [Equipment > ${who} > ${named} | ${number ?? mountCarry(named) ?? 40}].`;
}

/**
 * Reads a header's levels → `{ root, below }` or `{ error }`. `root` is `{ kind: 'carried' }`, `{ kind: 'worn' }` (the reader), `{ kind: 'keep',
 * person: { id, name } }` or `{ kind: 'asset', place }`; `below` the levels under it. `ctx` = `{ reader, people: [{ id, name }] }`; `number` is
 * the header's number (for the example of an error).
 */
export function rootOf(levels, { reader = '', people = [] } = {}, number = null) {
  const [first = '', second, ...rest] = levels;
  const head = low(first);
  if (head === 'carried') return { root: { kind: 'carried' }, below: levels.slice(1) };
  if (head === 'equipment' || head === 'belongings') {
    if (!second) return { error: `say whose: [${first} > You] or [${first} > a name].` };
    const name = low(second);
    const person = people.find(row => low(row.name) === name);
    // (a traveller who shares your name is theirs: the text then writes your own group as [Equipment > You])
    if (name === 'you' || (reader && name === low(reader) && !person)) return { root: { kind: 'worn' }, below: rest };
    if (person) return { root: { kind: 'keep', person: { id: person.id, name: person.name } }, below: rest };
    return { error: `no one called ${second} travels with you.` };
  }
  if (head === 'assets') {
    if (!second) return { error: 'say where: [Assets > a place].' };
    return { root: { kind: 'asset', place: second }, below: rest };
  }
  if (head.startsWith('in ') && first.slice(3).trim()) {
    const bag = first.slice(3).trim();
    const below = levels.length > 1 ? ` and [Carried > ${[bag, ...levels.slice(1)].join(' > ')}]` : '';
    return { error: `"In ${bag}" is gone: a bag is a group under whoever carries it now, like [Carried > ${bag} | 10]${below}.` };
  }
  if (head === 'left at') return { error: `"Left at" is Assets now: write [Assets > ${[second ?? 'a place', ...rest].join(' > ')}].` };
  return { error: rootsError(levels, number, people) };
}

/**
 * A root's levels as the text writes them (`reader` names the worn group; 'You' when there is none or when one of `people`, the travellers,
 * has that name).
 */
export function rootLevels(root, reader = '', people = []) {
  if (root.kind === 'carried') return ['Carried'];
  if (root.kind === 'worn') return ['Equipment', reader && !people.some(row => low(row.name) === low(reader)) ? reader : 'You'];
  if (root.kind === 'keep') return ['Equipment', root.person.name];
  return ['Assets', root.place];
}

/** A key that is the same for two roots that are the same place (names compared without case). */
export function rootKey(root) {
  if (root.kind === 'keep') return `keep:${root.person.id}`;
  if (root.kind === 'asset') return `asset:${low(root.place)}`;
  return root.kind;
}

/** Whose a root's things are: 'party' (Carried and your Equipment), a person's ID, or `asset:<place>`. */
export const ownerKey = root => (root.kind === 'keep' ? root.person.id : root.kind === 'asset' ? rootKey(root) : 'party');
