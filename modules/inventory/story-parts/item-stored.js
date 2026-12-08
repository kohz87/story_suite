// A `~ item` line finds what is stored elsewhere (static rule mark `cartLoad`, owner 6 Dec): with none of the item carried, a stack of that name left at a
// place (`place`) or on a stabled story mount (at its place) takes the line's note, count, kind, rarity or description. `left at: P` prefers the stack at
// P; one stack anywhere is that one; several at different places and no `left at` name the places and fail. The stack does not move.

import { samePlace } from '../reach.js';
import { stacksOf } from '../stacks.js';
import { standFinder } from '../mount-away.js';

/** `[{ stack, place }]` for every stack of the def stored at a place or on a stabled mount, in ID order. */
export function storedStacks(ctx, inv, defId) {
    const stand = standFinder(ctx, inv);
    return Object.values(inv.stacks).filter(stack => stack.def === defId).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
        .map(stack => ({ stack, place: stack.place ?? (stand(stack)?.withParty === false ? stand(stack).place : null) })).filter(row => row.place !== null);
}

/** The stacks of the def carried now: what is not left at a place, and not on a stabled mount. */
export function carriedNow(ctx, inv, defId) {
    const stand = standFinder(ctx, inv);
    return stacksOf(inv, defId).filter(stack => stand(stack)?.withParty !== false);
}

/** The stored stacks a `~` line means (the one place's, the one stack's), or `[]` when none is stored; several places without a `left at` match fail NOT_FOUND. */
export function storedFor(ctx, inv, def, down = null) {
    const all = storedStacks(ctx, inv, def.id);
    const there = down === null ? [] : all.filter(row => samePlace(row.place, down));
    const rows = there.length ? there : all;
    const places = [...new Set(rows.map(row => row.place))].sort();
    if (places.length > 1) ctx.fail('NOT_FOUND', `There is no ${def.name} carried; it is stored at ${places.join(' and ')}: say which with "left at:".`);
    return rows.map(row => row.stack);
}
