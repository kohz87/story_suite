// Which stacks are carriers (H22, Bag v4): a bag, a mount or a cart that adds a number to its owner's limit and holds what is in it or on it.
// A stack is one only when something made it one: it has its own number (`carry`: a Bag text header, `| mount`), its pack or its def made it
// one (`box`, a pack's `carry`, `mount`), the reader carries it as their bag (the Party paper-doll's Bag slot), or something is in or on it
// (`| in: Pack`). A name alone never does: a "Toy boat" or a "Sack of flour" is a thing. Its number is its own, else its pack's, else its
// name's default (carrier-names.js), else 0. Its kind is a mount's when it was made as one (`mount`), or when its name is a mount's. Pure.

import { isPlainObject } from '../scene/domains/common.js';
import { defCarry } from './queries-parts/carry.js';
import { knownCarrier, mountCarry } from './carrier-names.js';
import { BAG_PLACE, CARRY_MAX } from './state.js';

/** A carrier's own number as stored: a whole number from 0 to CARRY_MAX. */
export const isCarry = value => Number.isSafeInteger(value) && value >= 0 && value <= CARRY_MAX;

/**
 * The IDs of the stacks something names as its container, at the same place (one quick pass over the inventory; pass it to carrierOf when
 * asking about many stacks).
 */
export function holdersOf(inv) {
  const stacks = inv?.stacks ?? {};
  const out = new Set();
  for (const other of Object.values(stacks)) {
    const at = typeof other?.in === 'string' ? stacks[other.in] : null;
    if (at && at.place === other.place) out.add(at.id);
  }
  return out;
}

/** `{ kind: 'bag' | 'mount', carry }` for a carrier stack, else null. `holders` (holdersOf) saves walking the inventory for each stack. */
export function carrierOf(inv, stack, holders = null) {
  const def = isPlainObject(stack) ? inv?.defs?.[stack.def] : null;
  if (!isPlainObject(def) || def.kind === 'money') return null;
  const own = isCarry(stack.carry) ? stack.carry : null;
  const pack = defCarry(def);
  const made = stack.mount === true || def.mount === true;
  const holds = () => (holders ?? holdersOf(inv)).has(stack.id);
  const is = own !== null || made || def.box === true || pack !== null || stack.equipped === BAG_PLACE || holds();
  if (!is) return null;
  const mount = made || mountCarry(def.name) !== null;
  return { kind: mount ? 'mount' : 'bag', carry: own ?? pack ?? knownCarrier(def.name)?.carry ?? 0 };
}
