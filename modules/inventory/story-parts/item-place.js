// The story lines that put things down at a place and pick them up again (B2 item 2): `- item Wool blanket | qty: 2 | left at: the Stray Oar`
// and `+ item Wool blanket | from: the Stray Oar`.

import { placeOfLine } from '../left-place.js';
import { leftAt, leftStacks, pickUpAt } from '../left-move.js';
import { storedPlace } from '../place-resolve.js';
import { contentsOf } from '../container-holder.js';
import { atPlace, samePlace } from '../reach.js';

/** The stored name of the place a line puts things down at or picks them up from, or null. */
export function linePlace(ctx, inv, line) {
    const written = placeOfLine(line);
    return written === null ? null : storedPlace(ctx, inv, written);
}

/**
 * The stacks of a def left at the place the scene is at now (or one inside it), in ID order: within reach of a story line that changes or uses
 * them there (owner, 3 Dec: the handcart left at the cave was mended there, and the meat at the cave was eaten there).
 */
export function hereStacks(ctx, inv, defId) {
    let scene = null;
    try { scene = ctx.read('scene'); } catch { scene = null; }
    const now = scene?.place?.name ?? '';
    return Object.values(inv.stacks).filter(stack => stack.def === defId && stack.place !== undefined && samePlace(now, stack.place))
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Puts `qty` of these carried stacks (in this order) down at `place`, what is in or on it with it; with `v4` (a reply made with Bag v4's rules) yours there, an asset. */
export function putDown(ctx, inv, held, qty, place, v4 = true) {
    let left = qty;
    for (const stack of held) {
        if (!left) break;
        const n = Math.min(left, stack.qty);
        const id = leftAt(ctx, inv, stack, n, place);
        if (v4) for (const there of [inv.stacks[id], ...contentsOf(inv, id)]) if (there) there.owner = 'party';
        left -= n;
    }
}

/**
 * For a gain of `def`: what was left at the line's `from:` place is picked up first ({ taken, stacks, place }), else null. H22 (`v4`, a reply
 * made with Bag v4's rules): only when the scene is at that place; anywhere else it is out of reach and the line is refused.
 */
export function pickUpLine(ctx, inv, line, def, qty, holder, v4 = true) {
    const place = linePlace(ctx, inv, line);
    if (place === null || !leftStacks(inv, place, def.id).length) return null;
    if (v4 && !atPlace(ctx, place)) ctx.fail('REFUSED', `${def.name} is at ${place}, out of reach: it can be taken only when you are there.`);
    return { ...pickUpAt(ctx, inv, place, def.id, qty, holder), place };
}
