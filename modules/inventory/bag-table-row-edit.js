// Edits one row of the free-form table (H17): the stack's quantity, and its definition's name, description, category path, rarity and weight (so every stack
// of that definition shows it). A name renames the definition for every stack of it (a pack item, or one someone else carries too, gets a copy of its own that its owner's stacks
// move to), as the table shows; a name another item has points this stack at that item (H20). Refusals are ctx.fail.

import { cleanName, resolveDef, slugify, aliasKey } from '../scene/names.js';
import { clone } from '../scene/domains/common.js';
import { MAX_NAME } from './state.js';
import { BAG_PATH_DEPTH, BAG_SEGMENT_MAX } from './bag-path.js';
import { refuseBound, stackIn, take, freeId, storeDef } from './stacks.js';
import { descEdit } from './edit-parts/desc-edit.js';
import { numberEdit } from './edit-parts/number-edit.js';
import { isPiece } from './bag-table-pieces.js';

// The quantity change: fewer takes the difference off the stack, more adds it (a definition that does not stack takes only one; more pieces of
// gear are the Save's to make, after its moves: bag-table-pieces.js).
function setQty(ctx, inv, stack, qty) {
    refuseBound(ctx, inv, stack);
    const def = inv.defs[stack.def];
    if (qty > 1 && isPiece(inv, stack)) return;
    if (qty > 1 && def.stack === false) ctx.fail('REFUSED', `${def.name} does not stack: give each one its own row.`);
    if (qty < stack.qty) take(inv, stack, stack.qty - qty);
    else stack.qty = qty;
}

// A rename onto another item's name points the stack at that item, as the item sheet does (so a renamed copy can be named back): one that
// does not stack takes one at a time. The stacks are not merged here: the same Save may still move this one.
function repoint(ctx, inv, stack, target) {
    if (target.stack === false && stack.qty > 1) ctx.fail('REFUSED', `${target.name} does not stack: give each one its own row.`);
    stack.def = target.id;
}

// Renames the definition of `stack` for every stack of it its owner has; a pack definition, or one another person holds too, is copied first and the owner's stacks repointed.
function renameDef(ctx, inv, stack, written) {
    const original = inv.defs[stack.def];
    const name = cleanName(String(written ?? ''));
    if (!name || [...name].length > MAX_NAME) ctx.fail('INVALID', `An item's name is 1 to ${MAX_NAME} characters.`);
    const found = resolveDef(inv, name);
    if (found.status === 'ambiguous') ctx.fail('INVALID', `More than one item is called ${name}.`);
    if (found.status === 'found' && found.id !== original.id) return repoint(ctx, inv, stack, inv.defs[found.id]);
    const mine = other => (other.owner ?? 'party') === (stack.owner ?? 'party');
    const heldByOthers = Object.values(inv.stacks).some(other => other.def === original.id && !mine(other));
    if (heldByOthers || original.id.startsWith('pack.')) {
        const id = freeId(inv, `story/${slugify(name)}`);
        const copy = { ...clone(original), id, name };
        delete copy.soak;
        storeDef(inv, copy);
        for (const other of Object.values(inv.stacks)) if (other.def === original.id && (mine(other) || !heldByOthers)) other.def = id;
        return;
    }
    for (const [key, id] of Object.entries(inv.aliases)) if (id === original.id) delete inv.aliases[key];
    original.name = name;
    inv.aliases[aliasKey(name)] = original.id;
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
 * Applies `change` (`{ qty?, name?, desc?, path?, rarity?, weight? }`) to the stack `stackId` (a rarity, H26, is its definition's, as the name is). A name that is blank is refused by the rename (INVALID); a
 * description that is blank clears it. Returns the stack ID.
 */
export function editTableRow(ctx, inv, stackId, change) {
    const stack = stackIn(ctx, inv, stackId);
    // (more is added once it is the item the row names)
    const more = change.qty !== undefined && change.qty > stack.qty;
    if (change.qty !== undefined && !more) setQty(ctx, inv, stack, change.qty);
    if (change.name !== undefined && change.name !== inv.defs[stack.def]?.name) renameDef(ctx, inv, stack, change.name);
    if (more) setQty(ctx, inv, stack, change.qty);
    if (change.desc !== undefined) descEdit(ctx, inv, stack, { desc: change.desc ?? '' });
    if (change.path !== undefined) setPath(ctx, inv, stack.def, change.path);
    if (change.rarity !== undefined) inv.defs[stack.def].rarity = change.rarity;
    // (`inventory.edit`'s own rules: 0 to 99, never coins, never a cast member's piece; null is the default)
    if (change.weight !== undefined) numberEdit(ctx, inv, stack, { weight: change.weight });
    return stackId;
}
