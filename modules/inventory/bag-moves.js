// Where one item goes in a Bag Edit (H10): carried (loose, or into a container), worn (the equip rules), given to a person travelling with you
// (one keepsake, by the keepsake rules), left at a place, or picked up from a place. Each move uses the rules that already exist (containers,
// equip, keepsakes, left-at-place); this file only decides which one. Refusals are ctx.fail.

import { stackIn, refuseBound, refuseLeft } from './stacks.js';
import { leftAt, pickUpAt } from './left-move.js';
import { storedPlace } from './place-resolve.js';
import { containerEdit } from './edit-parts/container-edit.js';
import { giveAway } from './edit-parts/keepsake-edit.js';
import { personNamed } from './keepsake-people.js';
import { contentsOf } from './container-holder.js';
import { BAG_PLACE } from './state.js';

// Puts a carried item (taken off a place, or worn, first) loose or into a container; a picked-up item is checked against the nesting rule
// like any other carried item.
function carry(ctx, inv, stack, container) {
    if (stack.place !== undefined) {
        const ids = pickUpAt(ctx, inv, stack.place, stack.def, stack.qty).stacks;
        if (container) for (const id of ids) containerEdit(ctx, inv, inv.stacks[id], { container });
        return ids;
    }
    if (stack.equipped !== null && stack.equipped !== BAG_PLACE) stack.equipped = null;
    if (container) containerEdit(ctx, inv, stack, { container });
    else delete stack.in;
    return [stack.id];
}

function give(ctx, inv, stack, written) {
    refuseLeft(ctx, inv, stack);
    if (stack.equipped !== null) ctx.fail('REFUSED', `Take ${inv.defs[stack.def].name} off before you give it.`);
    if (stack.qty !== 1) ctx.fail('REFUSED', 'A keepsake is one item: give one at a time.');
    if (contentsOf(inv, stack.id).length) ctx.fail('REFUSED', `Take out what is in ${inv.defs[stack.def].name} before you give it.`);
    const person = personNamed(ctx, written) ?? ctx.fail('NOT_FOUND', 'NPC State has no one by that name.');
    giveAway(ctx, inv, stack, person);
    return [];
}

function leave(ctx, inv, stack, written) {
    if (stack.equipped !== null) ctx.fail('REFUSED', `Take ${inv.defs[stack.def].name} off before you leave it.`);
    if (typeof written !== 'string' || !written.trim()) ctx.fail('INVALID', 'Say where to leave it.');
    leftAt(ctx, inv, stack, stack.qty, storedPlace(ctx, inv, written.trim()));
    return [stack.id];
}

/**
 * Moves the item `stackId` (a stack ID) by `where`: `{ to: 'carried', container? }` (loose, or into a container's ID, '' for loose), `{ to:
 * 'carried', container? }` also picks an item up from its place), `{ to: 'worn', slot? }` (by item.equip), `{ to: 'give', person }` or
 * `{ to: 'left', place }`. Returns the stack IDs the item is in afterwards.
 */
export function moveItem(ctx, inv, stackId, where) {
    const stack = stackIn(ctx, inv, stackId);
    refuseBound(ctx, inv, stack);
    const container = where.container ? String(where.container) : null;
    if (where.to === 'carried') return carry(ctx, inv, stack, container);
    if (where.to === 'worn') {
        if (stack.place !== undefined) ctx.fail('REFUSED', 'Pick it up before you wear it.');
        // (the game's Wear path: it picks the gear place, and an accessory takes the first free one)
        ctx.call('item.equip', { stack: stack.id, ...(where.slot ? { slot: where.slot } : {}) });
        return [stack.id];
    }
    if (where.to === 'give') return give(ctx, inv, stack, where.person);
    if (where.to === 'left') return leave(ctx, inv, stack, where.place);
    return ctx.fail('INVALID', 'Say where the item goes.');
}
