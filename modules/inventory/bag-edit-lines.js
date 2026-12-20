// A Bag Edit whose lines each stand alone (owner, 14 Dec: deleting the reply that first gave an item undid a whole refill): new things, counts, words, deleted rows, and a
// thing put in a bag. It is stored without the guard that judges a Save whole (bag-edit-guard.js): each change is marked for the thing it is about, so a replay after
// a delete leaves off only what was about a thing that is gone, and a count the reader raised puts the thing back. Anything else (a rename, a
// category, a carrier's numbers, a container taken away, worn, given or taken back) is judged whole, as before.

import { escapeKey } from '../../core/ops.js';
import { contentsOf } from './container-holder.js';

const NEW = 'new:';
const made = id => typeof id === 'string' && id.startsWith(NEW);
const stackAt = id => `/stacks/${escapeKey(id)}`;
const defAt = id => `/defs/${escapeKey(id)}`;
const carrier = (inv, stack) => stack.carry !== undefined || stack.mount === true || inv.defs[stack.def]?.box === true || contentsOf(inv, stack.id).length > 0;

// A move that only says where a thing goes: a new one's, or a carried thing's that holds nothing, into a bag, out of it or onto a mount.
function plainMove(inv, move) {
    if (made(move.stack)) return move.to === 'carried' || move.to === 'left';
    const stack = inv.stacks[move.stack];
    return Boolean(stack) && move.to === 'carried' && stack.equipped === null && stack.place === undefined && !carrier(inv, stack);
}

/** Whether every line of `edit` (parseBagEdit's) stands alone; `inv` is the inventory the Save finds. */
export function linesStandAlone(inv, edit) {
    const { categories, containers, carriers, table } = edit;
    if (categories.add.length || categories.rename.length || categories.order.length || categories.set.length) return false;
    if (containers.rename.length || containers.remove.length || carriers.set.length || edit.takeBack.length || edit.bases.length) return false;
    if (table.edit.some(row => made(row.stack) || (row.name !== undefined && row.name !== inv.defs[inv.stacks[row.stack]?.def]?.name))) return false;
    if (table.delete.some(id => !inv.stacks[id] || carrier(inv, inv.stacks[id]))) return false;
    return edit.moves.every(move => plainMove(inv, move));
}

/** Stores, with a Save, what its new things stand on: their definitions and the names that find them (ctx.bring). `before`: the inventory as found. */
export function bringDefs(ctx, before, inv, more = []) {
    const ids = [...Object.keys(inv.stacks).filter(id => !Object.hasOwn(before.stacks, id)), ...more];
    const defs = new Set(ids.map(id => inv.stacks[id].def).filter(id => Object.hasOwn(before.defs, id)));
    for (const id of defs) ctx.bring('inventory', defAt(id));
    for (const [name, id] of Object.entries(before.aliases ?? {})) if (defs.has(id)) ctx.bring('inventory', `/aliases/${escapeKey(name)}`);
}

/** Marks the changes of a Save whose lines stand alone, after they are made: each is about its own thing, and a thing made more of is put back when it is gone. */
export function markLines(ctx, before, inv, edit) {
    const raised = [];
    for (const [id, was] of Object.entries(before.stacks)) {
        const now = inv.stacks[id];
        if (now && ['def', 'qty', 'in', 'on', 'owner', 'equipped', 'note'].every(key => now[key] === was[key])) continue;
        ctx.ifThere('inventory', stackAt(id));
        if (now && now.qty > was.qty) raised.push(id);
    }
    for (const row of edit.table.edit) {
        const was = before.stacks[row.stack];
        ctx.ifThere('inventory', defAt(was.def));
        if (row.qty === undefined) continue;
        // (the number the reader wrote, whatever the replies before it gave)
        if (before.defs[was.def]?.stack !== false) ctx.absolute('inventory', `${stackAt(row.stack)}/qty`);
        else if (row.qty > was.qty) raised.push(row.stack);
    }
    for (const id of edit.table.delete) ctx.absolute('inventory', `${stackAt(id)}/qty`);
    const back = [...new Set(raised)].filter(id => before.stacks[id].equipped === null);
    for (const id of back) ctx.bring('inventory', stackAt(id));
    bringDefs(ctx, before, inv, back);
}
