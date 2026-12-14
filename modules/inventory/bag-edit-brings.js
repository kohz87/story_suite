// What a Bag Edit's new things stand on (owner, 14 Dec: deleting the reply that first gave an item undid a whole refill): the definitions their stacks name and the
// names that find them, stored with the Save (ctx.bring) so a replay puts them back when the reply that made them was deleted.

import { escapeKey } from '../../core/ops.js';

/** Brings the definition, and the names of it, of each stack in `ids`; `before` is the inventory as the Save found it. */
export function bringDefs(ctx, before, inv, ids) {
    const defs = new Set([...ids].map(id => inv.stacks[id]?.def).filter(id => id && Object.hasOwn(before.defs, id)));
    for (const id of defs) ctx.bring('inventory', `/defs/${escapeKey(id)}`);
    for (const [name, id] of Object.entries(before.aliases ?? {})) if (defs.has(id)) ctx.bring('inventory', `/aliases/${escapeKey(name)}`);
}
