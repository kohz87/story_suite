// The story lines that put things down at a place and pick them up again (B2 item 2): `- item Wool blanket | qty: 2 | left at: the Stray Oar`
// and `+ item Wool blanket | from: the Stray Oar`.

import { placeOfLine } from '../left-place.js';
import { leftAt, leftStacks, pickUpAt } from '../left-move.js';
import { stacksOf } from '../stacks.js';
import { storedPlace } from '../place-resolve.js';
import { contentsOf } from '../container-holder.js';
import { atPlace } from '../reach.js';
import { nearSpot } from '../near-spot.js';
import { marked } from './shared-marked.js';

/** The stored name of the place a line puts things down at or picks them up from, or null. */
export function linePlace(ctx, inv, line) {
    const written = placeOfLine(line);
    return written === null ? null : storedPlace(ctx, inv, written);
}

/** Puts `qty` of these carried stacks (in this order) down at `place`, what is in or on it with it; `note` (not null) becomes the note of what was put down; with `v4` (a reply made with Bag v4's rules) yours there, an asset. */
export function putDown(ctx, inv, held, qty, place, v4 = true, note = null) {
    let left = qty;
    for (const stack of held) {
        if (!left) break;
        const n = Math.min(left, stack.qty);
        const id = leftAt(ctx, inv, stack, n, place);
        if (note !== null) inv.stacks[id].note = note;
        if (v4) for (const there of [inv.stacks[id], ...contentsOf(inv, id)]) if (there) there.owner = 'party';
        left -= n;
    }
}

/**
 * For a gain of `def`: what was left at the line's `from:` place is picked up first ({ taken, stacks, place }), else null. H22 (`v4`, a reply
 * made with Bag v4's rules): only when the scene is at that place; anywhere else it is out of reach and the line is refused. opts = { place?
 * (taken from there with no `from:`), orStart? (the place the reply began at counts too), apart? (it goes on to a mount, a cart or a companion's bag:
 * a pile of the same you carry stays with you; rule mark `loadApart`) }.
 */
export function pickUpLine(ctx, inv, line, def, qty, holder, v4 = true, opts = {}) {
    const place = opts.place ?? linePlace(ctx, inv, line);
    if (place === null || !leftStacks(inv, place, def.id).length) return null;
    // (itemSibling) a spot of the same town as the scene's is near enough
    if (v4 && !atPlace(ctx, place, opts.orStart === true) && !(marked(ctx, 'itemSibling') && nearSpot(ctx, place, opts.orStart === true))) ctx.fail('REFUSED', `${def.name} is at ${place}, out of reach: it can be taken only when you are there.`);
    return { ...pickUpAt(ctx, inv, place, def.id, qty, holder, !(opts.apart && marked(ctx, 'loadApart'))), place };
}

/**
 * (itemsHere3, owner, 3 Dec) A gain `from:` the place the scene is at or the reply began at, with none of it left there but as many already carried
 * (on the cart just taken along, say): already with you, so not a second.
 */
export function alreadyWithYou(ctx, inv, line, def, qty) {
    const place = linePlace(ctx, inv, line);
    if (place === null || leftStacks(inv, place, def.id).length || !atPlace(ctx, place, true)) return false;
    return stacksOf(inv, def.id, 'party').reduce((sum, stack) => sum + stack.qty, 0) >= qty;
}
