// Gear that does not stack, in a Bag Edit (owner, 13 Dec: the Edit shows alike pieces as one line with their count): a count above one means that many
// pieces, each a stack of its own, the further ones made like the first and where it is once the Save's moves are done. Refusals are ctx.fail.

import { addStack } from './stacks.js';
import { COND_MAX, MAX_UNSTACKED, condOf, condWrite } from './state.js';

/** Whether each one of the stack's item is a stack of its own: gear that does not stack. */
export const isPiece = (inv, stack) => inv?.defs?.[stack?.def]?.stack === false && inv.defs[stack.def].kind === 'equipment';

/** Makes `qty` pieces of the one piece `stackId`: the others beside it, with its owner, note, condition, place, bag, mount and wear. */
export function morePieces(ctx, inv, stackId, qty) {
    const first = inv.stacks[stackId];
    if (!first) return;
    if (qty > MAX_UNSTACKED) ctx.fail('INVALID', `${inv.defs[first.def].name} does not stack; at most ${MAX_UNSTACKED} can be given at once.`);
    const beside = Object.fromEntries(['equipped', 'in', 'on', 'place'].filter(key => first[key] !== undefined).map(key => [key, first[key]]));
    const cond = condOf(first, inv);
    for (let n = 1; n < qty; n += 1) {
        const piece = Object.assign(inv.stacks[addStack(ctx, inv, first.def, 1, first.owner, first.note)], beside);
        if (cond < COND_MAX) condWrite(ctx, inv, piece, cond - COND_MAX);
    }
}
