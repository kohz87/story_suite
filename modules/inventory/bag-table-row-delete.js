// Deletes one row of the free-form table (H17): the item goes. A worn item is taken off first, and a left item is picked up first (in the same
// Save's moves, or an earlier Save: removeContainer refuses a left item). A container's contents go Carried, loose (as H10's removal). Refusals are ctx.fail.

import { refuseBound, stackIn } from './stacks.js';
import { removeContainer } from './bag-containers-edit.js';

/** Deletes the stack `stackId`; returns the stack ID. */
export function deleteTableRow(ctx, inv, stackId) {
    const stack = stackIn(ctx, inv, stackId);
    refuseBound(ctx, inv, stack);
    if (stack.equipped !== null) ctx.fail('REFUSED', `Take ${inv.defs[stack.def].name} off before you delete it.`);
    return removeContainer(ctx, inv, stackId);
}
