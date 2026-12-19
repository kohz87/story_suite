// The reader's edits of containers in the Bag (H10). A container is any carried item something can go inside (the item sheet's rule), so making
// one makes a carried item; renaming one renames its item (a shared or pack item gets a copy of its own); removing one takes what is in it out
// into Carried (what is inside a container nested in it stays there). Refusals are ctx.fail.

import { cleanName, resolveDef, slugify, aliasKey } from '../scene/names.js';
import { clone } from '../scene/domains/common.js';
import { MAX_NAME } from './state.js';
import { goneDef } from './bag-again.js';
import { defineByName, addStack, freeId, storeDef, take, refuseBound, stackIn } from './stacks.js';

// A container's name: 1 to MAX_NAME characters.
function nameArg(ctx, written) {
    const name = cleanName(String(written ?? ''));
    if (!name || [...name].length > MAX_NAME) ctx.fail('INVALID', `A container's name is 1 to ${MAX_NAME} characters.`);
    return name;
}

/** Makes a new carried item of `written` for a container (one, yours, its own item that never stacks). A name another item has is refused, except a bag's: a second
 * bag of that name is one more of it (owner 6 Dec: a satchel for each twin; the Save then moves it to its owner). Returns its stack ID. */
export function addContainer(ctx, inv, env, written) {
    const name = nameArg(ctx, written);
    const found = resolveDef(inv, name);
    const gone = goneDef(inv, found, name);
    // (a name nothing has any more: a bag is one thing, whatever the item was)
    if (gone) {
        Object.assign(gone, { stack: false, box: true });
        return addStack(ctx, inv, gone.id, 1, 'party', '', false, false);
    }
    if (found.status === 'found') {
        const had = inv.defs[found.id];
        const lots = Object.values(inv.stacks).filter(stack => stack.def === had.id);
        if (had.stack === false && lots.length && lots.every(stack => had.box === true || stack.carry !== undefined)) return addStack(ctx, inv, had.id, 1, 'party', '', false, false);
        ctx.fail('REFUSED', `You already have an item called ${name}.`);
    }
    const { def, created } = defineByName(ctx, inv, name, env, { note: '', owner: 'party' }, true, { stack: false, box: true });
    if (!created) ctx.fail('REFUSED', `You already have an item called ${name}.`);
    return addStack(ctx, inv, def.id, 1, 'party', '', false, false);
}

/** Renames the container `stackId` (its item's name). A name another item has is refused. Returns the stack ID. */
export function renameContainer(ctx, inv, stackId, written) {
    const stack = stackIn(ctx, inv, stackId);
    const original = inv.defs[stack.def];
    const name = nameArg(ctx, written);
    if (name === original.name) return stackId;
    const found = resolveDef(inv, name);
    if (found.status === 'ambiguous') ctx.fail('INVALID', `More than one item is called ${name}.`);
    const gone = found.status === 'found' && found.id !== original.id && !found.id.startsWith('pack.') ? goneDef(inv, found, name) : null;
    if (gone) {
        // (a name nothing has any more is free: the bag keeps all that is its own)
        inv.defs[gone.id] = { ...clone(original), id: gone.id, name };
        delete inv.defs[gone.id].soak;
        stack.def = gone.id;
        return stackId;
    }
    if (found.status === 'found' && found.id !== original.id) ctx.fail('REFUSED', `You already have an item called ${name}.`);
    const shared = Object.values(inv.stacks).some(other => other.id !== stack.id && other.def === original.id);
    if (shared || original.id.startsWith('pack.')) {
        // (its copy keeps the weight and the carry capacity: a container is still a container)
        const id = freeId(inv, `story/${slugify(name)}`);
        const copy = { ...clone(original), id, name };
        delete copy.soak;
        storeDef(inv, copy);
        stack.def = id;
    } else {
        for (const [key, id] of Object.entries(inv.aliases)) if (id === original.id) delete inv.aliases[key];
        original.name = name;
        inv.aliases[aliasKey(name)] = original.id;
    }
    return stackId;
}

/** Removes the container `stackId`: what is in it (and in a container inside it) is carried loose. Returns the stack ID removed. */
export function removeContainer(ctx, inv, stackId) {
    const stack = stackIn(ctx, inv, stackId);
    refuseBound(ctx, inv, stack);
    if (stack.place !== undefined) ctx.fail('REFUSED', 'Pick it up before removing it.');
    for (const other of Object.values(inv.stacks)) if (other.in === stack.id) delete other.in;
    take(inv, stack, stack.qty);
    return stackId;
}
