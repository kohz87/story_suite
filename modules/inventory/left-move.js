// Putting things down at a place and picking them up again (B2, bag-engine item 2). A stack's `place` names where it was left; a left stack is
// not worn. A whole stack that moves keeps its ID, and what is inside a container moves with it. Part of a stack goes as a stack of its own,
// with the same note, condition and marks. Pure over the inventory and the ctx addStack needs; the caller has checked the names.

import { addStack, looseMatch } from './stacks-parts/granting.js';
import { take } from './stacks-parts/taking.js';
import { contentsOf } from './container-holder.js';
import { condOf, condWrite, COND_MAX } from './state.js';

const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** The stacks left at `place` (of one def when `defId` is given), in ID order. */
export function leftStacks(inv, place, defId = null) {
    return Object.values(inv?.stacks ?? {})
        .filter(stack => stack.place === place && (defId === null || stack.def === defId))
        .sort(byId);
}

const settle = (stack, place) => {
    if (place === null) delete stack.place;
    else {
        stack.place = place;
        // (set down at a place it is no longer on a mount: it is at the place)
        delete stack.on;
    }
};

// Moves `qty` of a stack to `place` (null: back to the Bag, into the container `holder` or loose); returns the stack ID that holds it there. `join` false: it
// stays a stack of its own.
function move(ctx, inv, stack, qty, place, holder = null, join = true) {
    // (replayed after a delete: with the pile it is picked up from gone, or the stack it is put down from, the whole change is left off,
    // so nothing is made out of a thing that is not there)
    ctx.whileSame?.('inventory', `/stacks/${stack.id}/${stack.place === undefined ? 'def' : 'place'}`);
    const inside = qty === stack.qty ? contentsOf(inv, stack.id) : [];
    const cond = condOf(stack, inv);
    const stackable = inv.defs?.[stack.def]?.stack !== false && stack.key !== true;
    const found = join && stackable && !inside.length ? looseMatch(inv, stack.def, stack.owner, stack.note, stack.id, cond, holder, place) : null;
    if (found) {
        found.qty += qty;
        if (stack.story === true) found.story = true;
        take(inv, stack, qty);
        return found.id;
    }
    if (qty < stack.qty) {
        take(inv, stack, qty);
        const id = addStack(ctx, inv, stack.def, qty, stack.owner, stack.note, stack.key === true, stack.story === true);
        settle(inv.stacks[id], place);
        if (holder !== null) inv.stacks[id].in = holder;
        if (cond < COND_MAX) condWrite(ctx, inv, inv.stacks[id], cond - COND_MAX);
        return id;
    }
    // (the contents are asked first: once the container has moved they no longer read as inside it)
    for (const held of inside) {
        held.equipped = null;
        settle(held, place);
    }
    if (holder === null) delete stack.in;
    else stack.in = holder;
    stack.equipped = null;
    settle(stack, place);
    return stack.id;
}

/** Puts `qty` of a carried stack down at `place`; returns the stack ID left there. `join` false: it stays apart from one like it there. */
export function leftAt(ctx, inv, stack, qty, place, join = true) {
    return move(ctx, inv, stack, qty, place, null, join);
}

/** Picks up this one stack, whole, from its place, apart from a loose one like it: its ID. */
export function pickUpStack(ctx, inv, stack) {
    return move(ctx, inv, stack, stack.qty, null, null, false);
}

/** Picks up at most `qty` of a def left at `place`, into `holder` or loose: { taken, have, stacks } (the carried stack IDs that hold it now). `join` false: apart from one like it you carry. */
export function pickUpAt(ctx, inv, place, defId, qty, holder = null, join = true) {
    const found = leftStacks(inv, place, defId);
    const have = found.reduce((sum, stack) => sum + stack.qty, 0);
    const stacks = [];
    let left = Math.min(qty, have);
    for (const stack of found) {
        if (!left) break;
        const n = Math.min(left, stack.qty);
        stacks.push(move(ctx, inv, stack, n, null, holder, join));
        left -= n;
    }
    return { taken: Math.min(qty, have), have, stacks };
}
