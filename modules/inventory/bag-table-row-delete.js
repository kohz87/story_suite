// Deletes one row of the free-form table (H17): the item goes. Worn gear is taken off first (the same Save's move); a pack carried as a bag
// goes as it is; a left item goes where it lies (picking it up first would merge it into a carried stack of the same item). A container's
// contents go Carried, loose (as H10's removal). Refusals are ctx.fail.

import { refuseBound, stackIn, take } from './stacks.js';
import { removeContainer } from './bag-containers-edit.js';
import { BAG_PLACE } from './state.js';

/** Deletes the stack `stackId`; returns the stack ID. */
export function deleteTableRow(ctx, inv, stackId) {
    const stack = stackIn(ctx, inv, stackId);
    refuseBound(ctx, inv, stack);
    if (stack.equipped !== null && stack.equipped !== BAG_PLACE) ctx.fail('REFUSED', `Take ${inv.defs[stack.def].name} off before you delete it.`);
    if (stack.place !== undefined) {
        for (const other of Object.values(inv.stacks)) if (other.in === stack.id) delete other.in;
        take(inv, stack, stack.qty);
        return stackId;
    }
    return removeContainer(ctx, inv, stackId);
}
