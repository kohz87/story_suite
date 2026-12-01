// Putting things down at a place and picking them up again (B2, bag-engine item 2). A stack's `place` names where it was left; a left
// stack is its own stack (no `in`, not worn). Pure over the inventory and the ctx addStack needs; the caller has checked the names.

import { addStack } from './stacks-parts/granting.js';
import { take, takeAcross } from './stacks-parts/taking.js';

/** The stacks left at `place` (of one def when `defId` is given), in ID order. */
export function leftStacks(inv, place, defId = null) {
    return Object.values(inv?.stacks ?? {})
        .filter(stack => stack.place === place && (defId === null || stack.def === defId))
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * Puts `qty` of a carried stack down at `place`: the count leaves the stack (which goes when it reaches 0) and the same def, owner and note
 * left at that place gains it, else a new stack with `place` set. Returns the stack ID left at the place.
 */
export function leftAt(ctx, inv, stack, qty, place) {
    const stackable = inv.defs?.[stack.def]?.stack !== false;
    const same = stackable ? leftStacks(inv, place, stack.def).find(other => other.owner === stack.owner && other.note === stack.note && other.equipped === null) : null;
    take(inv, stack, qty);
    if (same) {
        same.qty += qty;
        return same.id;
    }
    const id = addStack(ctx, inv, stack.def, qty, stack.owner, stack.note, false, stack.story === true);
    inv.stacks[id].place = place;
    return id;
}

/** Picks up `qty` of a def left at `place` (as many as there are, at most `qty`): { taken, have }, the stacks left as they were. */
export function pickUpAt(inv, place, defId, qty) {
    const found = leftStacks(inv, place, defId);
    const have = found.reduce((sum, stack) => sum + stack.qty, 0);
    const taken = Math.min(qty, have);
    takeAcross(inv, found, taken);
    return { taken, have };
}
