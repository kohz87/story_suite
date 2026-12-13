// The inventory tail's Bag v4 phrases (H22): what one person carries with what is in or on each of their carriers ("Crock, Fresh boar meat;
// in Leather pack: Brass shears, Oatcake rations ×4"), a companion's keepsakes ("Herb satchel [her own]"), and what is at a place ("Grey
// mule, carrying Fishing net"). A phrase that starts a carrier's part is a partPhrase: the packer joins it with "; " (packing.js). Pure over
// the listItems rows.

import { itemPhrase } from './phrases.js';
import { carrierOf } from '../carrier-of.js';
import { partPhrase } from './packing.js';

const OWN = Object.freeze({ male: 'his own', female: 'her own' });

// A row's carrier (its kind and number), from the stack it is.
const carrierOfRow = (inventory, row) => carrierOf(inventory, inventory?.stacks?.[row.stack]);

/**
 * The phrases of `rows` (one owner's carried rows, not worn) as the tail tells them: the loose ones first (`asOne` joins same-named ones),
 * then each carrier that holds something, "in X:" for a bag and "on X:" for a mount or cart, with what it holds (a carrier inside it after
 * it). A carrier that holds nothing is a loose thing. `noteChars` as itemPhrase takes it; `mountOf(row)` the story mount a loose row is loaded on
 * (its name) or null.
 */
export function carriedPhrases(inventory, rows, { asOne = list => list, noteChars = 40, mountOf = () => null } = {}) {
  const ids = new Set(rows.map(row => row.stack));
  const inside = row => (row.in && ids.has(row.in) ? row.in : null);
  const holds = row => rows.some(other => inside(other) === row.stack);
  const out = [];
  const part = holder => {
    const box = rows.find(row => row.stack === holder);
    const kind = carrierOfRow(inventory, box)?.kind === 'mount' ? 'on' : 'in';
    const own = rows.filter(row => inside(row) === holder);
    const phrases = asOne(own.filter(row => !holds(row))).map(row => itemPhrase(row, noteChars));
    if (phrases.length) out.push(partPhrase(`${kind} ${box.name}`, phrases[0]), ...phrases.slice(1));
    for (const row of own.filter(holds)) part(row.stack);
  };
  const free = rows.filter(row => !inside(row) && !holds(row));
  out.push(...asOne(free.filter(row => !mountOf(row))).map(row => itemPhrase(row, noteChars)));
  // (what is loaded on a story mount travelling with you: "on Piebald ox: Dried plums ×3")
  for (const name of [...new Set(free.map(mountOf).filter(Boolean))]) {
    const phrases = asOne(free.filter(row => mountOf(row) === name)).map(row => itemPhrase(row, noteChars));
    out.push(partPhrase(`on ${name}`, phrases[0]), ...phrases.slice(1));
  }
  for (const row of rows.filter(row => !inside(row) && holds(row))) part(row.stack);
  return out;
}

/** A companion's keepsakes as phrases: "Herb satchel [her own]" (`gender` 'male', 'female' or '': "their own"). */
export function keepsakePhrases(keepsakes, gender) {
  return (Array.isArray(keepsakes) ? keepsakes : []).map(entry => `${entry.name} [${OWN[gender] ?? 'their own'}]`);
}

/**
 * What is at one place as phrases (`rows` the rows left there): the loose things, and each carrier with what is on or in it ("Grey mule,
 * carrying Fishing net"; a bag "Old chest, holding Rope"). `asOne` joins same-named things that lie together.
 */
export function placePhrases(inventory, rows, asOne = list => list) {
  const ids = new Set(rows.map(row => row.stack));
  const inside = row => (row.in && ids.has(row.in) ? row.in : null);
  const holds = row => rows.some(other => inside(other) === row.stack);
  // (what holds something is its own phrase, where it stood)
  const joined = list => {
    const one = new Map(asOne(list.filter(row => !holds(row))).map(row => [row.stack, row]));
    return list.filter(row => holds(row) || one.has(row.stack)).map(row => one.get(row.stack) ?? row);
  };
  const said = row => {
    const held = joined(rows.filter(other => inside(other) === row.stack));
    if (!held.length) return itemPhrase(row);
    const verb = carrierOfRow(inventory, row)?.kind === 'mount' ? 'carrying' : 'holding';
    return `${itemPhrase(row)}, ${verb} ${held.map(said).join(' and ')}`;
  };
  return joined(rows.filter(row => !inside(row))).map(said);
}
