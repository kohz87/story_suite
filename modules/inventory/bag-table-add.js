// Adds an item from the free-form table (H17): a new carried item of the name (one stack of `qty`, loose), with its description and category
// path on its definition. A name another item already has is refused (the reader edits that row instead). Refusals are ctx.fail.

import { cleanDesc } from './desc.js';
import { defineByName, addStack } from './stacks.js';
import { resolveDef } from '../scene/names.js';

/**
 * Makes the row `{ name, qty, desc, path, rarity? }` as a new carried item; returns its stack ID. `made` (a Set of definition IDs this Save made):
 * a second row of a name this Save made is another stack of it (owner, 3 Dec: the same new shawl for each twin), not a refusal.
 */
export function addTableRow(ctx, inv, env, row, made = null) {
    const found = resolveDef(inv, row.name);
    if (found.status === 'found' && made?.has(found.id)) return addStack(ctx, inv, found.id, row.qty ?? 1, 'party', '', false, false);
    if (found.status !== 'none') ctx.fail('REFUSED', `You already have an item called ${row.name}.`);
    const { def, created } = defineByName(ctx, inv, row.name, env, { note: '', owner: 'party' }, true, {});
    if (!created) ctx.fail('REFUSED', `You already have an item called ${row.name}.`);
    made?.add(def.id);
    const desc = cleanDesc(row.desc);
    if (desc !== null) def.desc = desc;
    if (row.path?.length) def.path = [...row.path];
    if (row.rarity) def.rarity = row.rarity;
    return addStack(ctx, inv, def.id, row.qty ?? 1, 'party', '', false, false);
}
