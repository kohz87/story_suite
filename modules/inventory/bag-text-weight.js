// What one of an item weighs, written in the Bag text as the last field of its line: "Bathtub | 1 | tin | weight: 30", "Rope | 2 | | weight: 6"
// with no note. It is written only for an item that has a weight of its own; a line with none has its default. Which lines may be given one:
// any item, never coins, a mount or a cart, nor a keepsake (each counts as one). Pure.

import { GEAR } from './gear/stats-parts/constants.js';
import { readsAsMount } from './story-parts/item-weight.js';

const tidy = text => String(text ?? '').replace(/\s+/g, ' ').trim();
const FIELD = /^weight\s*:/i;

/**
 * An item line's `fields` after its name → `{ fields, weight, bad }`: the fields without the weight, the number written (null for none), and `bad: true`
 * when what is written is no weight, `early: true` when a weight is not the last field. A weight field followed by an empty one is a note of those words
 * (weightField writes such a note so): a line the reader typed so is told to put it at the end (bag-text-line.js).
 */
export function readWeight(fields) {
  const early = fields.slice(0, -1).some(field => FIELD.test(tidy(field)));
  const last = tidy(fields.at(-1));
  if (last === '' && fields.length > 2 && FIELD.test(tidy(fields.at(-2)))) return { fields: fields.slice(0, -1), weight: null, bad: false, early };
  if (!FIELD.test(last)) return { fields, weight: null, bad: false, early };
  const said = tidy(last.replace(FIELD, ''));
  const weight = /^\d+$/.test(said) ? Number(said) : NaN;
  return { fields: fields.slice(0, -1), weight: weight <= GEAR.weight.max ? weight : null, bad: !(weight <= GEAR.weight.max), early };
}

/** The end of an item's line: " | weight: 6", '' for none (" |" after a note that itself reads as a weight, so it stays a note). */
export const weightField = (weight, note) => (Number.isSafeInteger(weight) ? ` | weight: ${weight}` : FIELD.test(tidy(note)) ? ' |' : '');

/** What a line that is no weight needs, or one with its weight before the end (`early`). */
export const weightHelp = (name, early = false) => early ? `the weight goes at the end of the line, like ${name} | 1 | old | weight: 6.` : `the weight is a whole number from 0 to ${GEAR.weight.max}, like ${name} | 1 | | weight: 6.`;

/** Why the line `edited` may not be given a weight ('' when it may): `item` the model's (none for a new line), `items` all of them, `keepsake` whether the line becomes a keepsake. */
export function noWeight(edited, item, items, keepsake) {
  if (item?.kind === 'money') return 'coins weigh nothing.';
  if (keepsake) return `${edited.name} is a keepsake there, and each keepsake counts as 1: take its weight off.`;
  const mount = readsAsMount(edited.name) || (item && [...items].some(other => other.def === item.def && other.carrier?.kind === 'mount'));
  return mount ? `${edited.name} is a mount or cart, which has no weight to set: take its weight off.` : '';
}
