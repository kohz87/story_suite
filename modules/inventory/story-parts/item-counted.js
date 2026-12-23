// What an item line's receipt says for the reply's Changes list (scene/domains/core/reply-changes.js) of things you do not carry: they lie at a place, or on a mount
// that is not with the party, so they are no part of the count you have with you. For showing only.

import { cleanName } from '../../scene/names.js';
import { standFinder } from '../mount-away.js';

// (where the mount truly stands, also for a line read with it in reach)
const standing = (ctx, inv) => standFinder(ctx.townReach ? { ...ctx, townReach: null } : ctx, inv);

/** "at Loft", "on Ash wagon": where a lot you do not carry lies, else null. */
export function countSpot(ctx, inv, stack) {
    if (stack.place !== undefined) return `at ${cleanName(String(stack.place).split(' / ').at(-1))}`;
    const stand = standing(ctx, inv)(stack);
    return stand?.withParty === false ? `on ${stand.name}` : null;
}

/** How many of the `qty` taken from `held`, in this order, were not carried. */
export function takenStored(ctx, inv, held, qty) {
    const stand = standing(ctx, inv);
    let left = qty;
    let stored = 0;
    for (const stack of held) {
        const n = Math.min(left, stack.qty);
        if (stack.place !== undefined || stand(stack)?.withParty === false) stored += n;
        left -= n;
    }
    return stored;
}
