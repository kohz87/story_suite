// Edits one row of the free-form table (H17): the stack's quantity, and its definition's name, description and category path (so every stack
// of that definition shows it). A name goes through the container rename (a shared item gets its own copy, as H10 does). Refusals are ctx.fail.

import { cleanName } from '../scene/names.js';
import { BAG_PATH_DEPTH, BAG_SEGMENT_MAX } from './bag-path.js';
import { refuseBound, stackIn, take } from './stacks.js';
import { renameContainer } from './bag-containers-edit.js';
import { descEdit } from './edit-parts/desc-edit.js';

// The quantity change: fewer takes the difference off the stack, more adds it (a definition that does not stack takes only one).
function setQty(ctx, inv, stack, qty) {
    refuseBound(ctx, inv, stack);
    const def = inv.defs[stack.def];
    if (qty > 1 && def.stack === false) ctx.fail('REFUSED', `${def.name} does not stack: give each one its own row.`);
    if (qty < stack.qty) take(inv, stack, stack.qty - qty);
    else stack.qty = qty;
}

// The category path on the definition: up to three named levels, an empty list taking the kind group's path back.
function setPath(ctx, inv, defId, path) {
    const def = inv.defs[defId];
    if (path.length > BAG_PATH_DEPTH) ctx.fail('INVALID', `A category has up to ${BAG_PATH_DEPTH} levels.`);
    const levels = path.map(level => cleanName(String(level))).filter(level => level);
    if (levels.some(level => [...level].length > BAG_SEGMENT_MAX)) ctx.fail('INVALID', `Each level of a category is 1 to ${BAG_SEGMENT_MAX} characters.`);
    if (levels.length) def.path = levels;
    else delete def.path;
}

/**
 * Applies `change` (`{ qty?, name?, desc?, path? }`) to the stack `stackId`. A name that is blank is refused by the rename (INVALID); a
 * description that is blank clears it. Returns the stack ID.
 */
export function editTableRow(ctx, inv, stackId, change) {
    const stack = stackIn(ctx, inv, stackId);
    if (change.qty !== undefined) setQty(ctx, inv, stack, change.qty);
    if (change.name !== undefined && change.name !== inv.defs[stack.def]?.name) renameContainer(ctx, inv, stack.id, change.name);
    if (change.desc !== undefined) descEdit(ctx, inv, stack, { desc: change.desc ?? '' });
    if (change.path !== undefined) setPath(ctx, inv, stack.def, change.path);
    return stackId;
}
