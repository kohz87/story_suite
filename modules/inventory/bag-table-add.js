// Adds an item from the free-form table (H17): a new carried item of the name (one stack of `qty`, loose), with its description and category
// path on its definition. A name nothing has any more is that item again (bag-again.js). A name another item has is refused (the reader edits that row
// instead), unless the row asks for one `more` of it, for someone else or somewhere else. Refusals are ctx.fail.

import { cleanDesc } from './desc.js';
import { defineByName, addStack } from './stacks.js';
import { resolveDef } from '../scene/names.js';
import { goneDef } from './bag-again.js';
import { numberEdit } from './edit-parts/number-edit.js';
import { isPiece } from './bag-table-pieces.js';

// One stack of the row's count; of gear that does not stack, one piece (the Save makes the others once it is where it goes: bag-table-pieces.js).
function put(ctx, inv, def, qty) {
    if (qty > 1 && isPiece(inv, { def: def.id })) return addStack(ctx, inv, def.id, 1, 'party', '', false, false);
    if (qty > 1 && def.stack === false) ctx.fail('REFUSED', `${def.name} does not stack: give each one its own row.`);
    return addStack(ctx, inv, def.id, qty, 'party', '', false, false);
}

/**
 * Makes the row `{ name, qty, desc, path, rarity?, weight?, more? }` as a new carried item; returns its stack ID. `made` (a Set of definition IDs this Save made):
 * a second row of a name this Save made is another stack of it (owner, 3 Dec: the same new shawl for each twin), not a refusal.
 */
export function addTableRow(ctx, inv, env, row, made = null) {
    const id = makeRow(ctx, inv, env, row, made);
    if (row.weight !== undefined) numberEdit(ctx, inv, inv.stacks[id], { weight: row.weight });
    return id;
}

// The row's stack and, for a new item, its definition.
function makeRow(ctx, inv, env, row, made) {
    const qty = row.qty ?? 1;
    const found = resolveDef(inv, row.name);
    if (found.status === 'found' && (made?.has(found.id) || row.more === true)) return put(ctx, inv, inv.defs[found.id], qty);
    const gone = goneDef(inv, found, row.name);
    if (!gone && found.status !== 'none') ctx.fail('REFUSED', `You already have an item called ${row.name}.`);
    const { def, created } = gone ? { def: gone, created: true } : defineByName(ctx, inv, row.name, env, { note: '', owner: 'party' }, true, {});
    if (!created) ctx.fail('REFUSED', `You already have an item called ${row.name}.`);
    made?.add(def.id);
    // (more than one of it, written as a line: no longer the one bag it was last)
    if (gone && def.box === true && qty > 1) {
        delete def.box;
        def.stack = def.kind !== 'equipment';
    }
    const desc = cleanDesc(row.desc);
    // (written back with no words, it keeps the ones it had)
    if (desc !== null) def.desc = desc;
    if (row.path?.length) def.path = [...row.path];
    else if (gone) delete def.path;
    if (row.rarity) def.rarity = row.rarity;
    return put(ctx, inv, def, qty);
}
