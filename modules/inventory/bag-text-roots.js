// Where a group of the Bag's text is (H20): the header's first levels name the root, the rest are the category path (up to three levels; more
// fold into the last, as Inventory Block did). The roots: "Carried", "In <bag>" (a bag you carry), "Equipment > <person>" (you, or someone
// travelling with you) and "Left at > <place>". Pure.

import { BAG_PATH_DEPTH, BAG_SEGMENT_MAX } from './bag-path.js';

const low = text => String(text ?? '').toLowerCase();
const ROOTS = 'A group starts with Carried, In <bag>, Equipment > <person> or Left at > <place>.';

// The levels below the root as a path: the fourth level and the ones after it join the third.
function pathOf(levels) {
  if (levels.length <= BAG_PATH_DEPTH) return levels;
  return [...levels.slice(0, BAG_PATH_DEPTH - 1), levels.slice(BAG_PATH_DEPTH - 1).join(' / ')];
}

/**
 * Reads a header's levels → `{ root, path }` or `{ error }`. `root` is `{ kind: 'carried' }`, `{ kind: 'in', bag }` (the bag's name as written),
 * `{ kind: 'worn' }` (the reader), `{ kind: 'keep', person: { id, name } }` or `{ kind: 'left', place }`. `ctx` = `{ reader, people: [{ id,
 * name }], bags(name) }`: `bags` answers how many things you carry go by that name (0: none, 2 or more: which one is unclear).
 */
export function rootOf(levels, { reader = '', people = [], bags = () => 1 } = {}) {
  const [first = '', second, ...rest] = levels;
  const head = low(first);
  let root = null;
  let below = [];
  if (head === 'carried') {
    root = { kind: 'carried' };
    below = levels.slice(1);
  } else if (head.startsWith('in ') && first.slice(3).trim()) {
    const bag = first.slice(3).trim();
    const count = bags(bag);
    if (count === 0) return { error: `Nothing you carry is called ${bag}.` };
    if (count > 1) return { error: `More than one thing you carry is called ${bag}: rename one.` };
    root = { kind: 'in', bag };
    below = levels.slice(1);
  } else if (head === 'equipment') {
    if (!second) return { error: 'Say whose: [Equipment > You] or [Equipment > a name].' };
    const name = low(second);
    const person = people.find(row => low(row.name) === name);
    // (a traveller who shares your name is theirs: the text then writes your own group as [Equipment > You])
    if (name === 'you' || (reader && name === low(reader) && !person)) root = { kind: 'worn' };
    else if (person) root = { kind: 'keep', person: { id: person.id, name: person.name } };
    else return { error: `No one called ${second} travels with you.` };
    below = rest;
  } else if (head === 'left at') {
    if (!second) return { error: 'Say where: [Left at > a place].' };
    root = { kind: 'left', place: second };
    below = rest;
  } else {
    return { error: ROOTS };
  }
  const path = pathOf(below);
  if (path.some(level => [...level].length > BAG_SEGMENT_MAX)) return { error: `Each level of a group is 1 to ${BAG_SEGMENT_MAX} characters.` };
  return { root, path };
}

/**
 * A root's levels as the text writes them (`reader` names the worn group; 'You' when there is none or when one of `people`, the travellers,
 * has that name).
 */
export function rootLevels(root, reader = '', people = []) {
  if (root.kind === 'carried') return ['Carried'];
  if (root.kind === 'in') return [`In ${root.bag}`];
  if (root.kind === 'worn') return ['Equipment', reader && !people.some(row => low(row.name) === low(reader)) ? reader : 'You'];
  if (root.kind === 'keep') return ['Equipment', root.person.name];
  return ['Left at', root.place];
}

/** A key that is the same for two roots that are the same place (names compared without case). */
export function rootKey(root) {
  if (root.kind === 'in') return `in:${low(root.bag)}`;
  if (root.kind === 'keep') return `keep:${root.person.id}`;
  if (root.kind === 'left') return `left:${low(root.place)}`;
  return root.kind;
}
