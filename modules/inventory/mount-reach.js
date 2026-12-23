// Where a stack really is, for a story line (static rule mark `cartLoad`): a stack on a stabled story mount, or in a bag on it, is at the mount's
// place, out of reach like a stack with `place` unless the scene is at that place (mount-away.js reads the stand, the `in` chain followed).
// A chat with no stack on a mount asks nothing. Pure over the inventory draft.

import { standFinder } from './mount-away.js';
import { atPlace } from './reach.js';

/** Whether `stack` is on (or in a bag on) a stabled mount: its load is not the reader's, also when a line reaches it (`townReach`). */
export const onStabled = (ctx, inv, stack) => standFinder(ctx.townReach ? { ...ctx, townReach: null } : ctx, inv)(stack)?.withParty === false;

/** `stacks` less those out of reach at a stabled mount's place (the scene being at that place reaches them). */
export function notAway(ctx, inv, stacks) {
    if (!stacks.some(stack => stack.on !== undefined || stack.in !== undefined)) return stacks;
    const stand = standFinder(ctx, inv);
    return stacks.filter(stack => { const at = stand(stack); return at?.withParty !== false || atPlace(ctx, at.reach ?? at.place, true); });
}
