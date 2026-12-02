// Which stacks are carriers (H22, Bag v4): a bag, a mount or a cart that adds a number to its owner's limit and holds what is in it or on it.
// A stack is one when it has its own number (`carry`, the reader's or the story's), was made as one (`box`, a pack's `carry`), holds
// something, or is a single item whose name is a known bag or mount (carrier-names.js) or that the game's bag rule calls a bag. Its number
// is its own, else its pack's, else its name's default, else 0. Its kind is a mount's when it was made as one (`mount`) or its name is a
// mount's. Pure.

import { isPlainObject } from '../scene/domains/common.js';
import { defCarry } from './queries-parts/carry.js';
import { bagLike } from './gear/carry-parts/bag-like.js';
import { knownCarrier, mountCarry } from './carrier-names.js';
import { CARRY_MAX } from './state.js';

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
  const known = knownCarrier(def.name);
  const pack = defCarry(def);
  // (a piece worn in a gear slot of its own, a belt pouch say, is a piece of gear unless it was made a carrier)
  const single = stack.qty === 1 && !(def.kind === 'equipment' && def.slot);
  const mount = stack.mount === true || def.mount === true || (single && mountCarry(def.name) !== null);
  const holds = () => (holders ?? holdersOf(inv)).has(stack.id);
  const is = own !== null || def.box === true || pack !== null || mount || (single && (known !== null || bagLike(def, 0))) || holds();
  if (!is) return null;
  return { kind: mount ? 'mount' : 'bag', carry: own ?? pack ?? known?.carry ?? 0 };
}
