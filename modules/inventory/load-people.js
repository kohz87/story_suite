// One load and one limit per person (H22, Bag v4). A person's limit is their base (the reader's: the chat's own number, else the load
// setting; a companion's: their own number, else 30) plus the number of every carrier they have (a bag, a mount, a cart). Their load is the
// weight of everything they carry and wear, carriers and what is in or on them included (coins weigh nothing), and each keepsake they keep
// (one each). What is left at a place counts to nobody: a stabled mount adds nothing until it is taken again. Encumbered is the load at or
// over the limit (gear/carry.js atLimit). Pure.

import { isPlainObject } from '../scene/domains/common.js';
import { atLimit } from './gear/carry-parts/load.js';
import { weightFor } from './gear/stats-parts/weight.js';
import { loadLimitOf } from './load-limit.js';
import { CARRY_MAX } from './state.js';
import { carrierOf, holdersOf } from './carrier-of.js';
import { withRoom } from './skill-room.js';

/** A companion's base limit when nothing sets it. */
export const PERSON_BASE = 30;

const isLimit = value => Number.isSafeInteger(value) && value >= 1 && value <= CARRY_MAX;

/** A person's base limit: their own number in the chat (`inv.limits[owner]`), else the load setting `fixed` for the reader ('party') and PERSON_BASE for anyone else. */
export function baseOf(inv, owner, fixed) {
  const own = isPlainObject(inv?.limits) ? inv.limits[owner] : undefined;
  if (isLimit(own)) return own;
  return owner === 'party' ? loadLimitOf(fixed) : PERSON_BASE;
}

/**
 * `{ owner, base, carriers: [{ stack, name, kind, carry }], limit, load, encumbered }` for `owner` ('party' or a person's ID). `fixed` is the
 * load setting; `keepsakes` how many keepsakes the person keeps (each weighs 1); `away(stack)` whether a stack is on a stabled mount (mount-load.js): its
 * load is at the mount's place and counts to nobody. `also(stack)`: whether a stack another owner has counts to this person too (what is loaded on a
 * companion's mount, own-load.js `heldBy`). `roomFor` (skill-room.js skillRooms): what a container of the reader's called as one of their skills holds.
 */
export function personLoad(inv, owner, { fixed, keepsakes = 0, away = null, also = null, roomFor = null } = {}) {
  const defs = isPlainObject(inv?.defs) ? inv.defs : {};
  const stacks = Object.values(isPlainObject(inv?.stacks) ? inv.stacks : {}).filter(stack => isPlainObject(stack) && (stack.owner === owner || (also !== null && also(stack))) && stack.place === undefined && isPlainObject(defs[stack.def]) && !(away && away(stack)));
  let load = Number.isSafeInteger(keepsakes) && keepsakes > 0 ? keepsakes : 0;
  const carriers = [];
  const holders = holdersOf(inv);
  for (const stack of stacks.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    load += weightFor(defs[stack.def]) * (Number.isSafeInteger(stack.qty) ? stack.qty : 0);
    const carrier = withRoom(carrierOf(inv, stack, holders), stack, defs[stack.def].name, roomFor);
    if (carrier) carriers.push({ stack: stack.id, name: defs[stack.def].name, kind: carrier.kind, carry: carrier.carry });
  }
  const base = baseOf(inv, owner, fixed);
  const limit = base + carriers.reduce((sum, row) => sum + row.carry, 0);
  return { owner, base, carriers, limit, load, encumbered: atLimit(load, limit) };
}

/** A place's cap (`inv.caps[place]`, a whole number), or null when it is unlimited. */
export function capOf(inv, place) {
  const value = isPlainObject(inv?.caps) ? inv.caps[place] : undefined;
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}
