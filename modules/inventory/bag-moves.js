// Where one item goes in a Bag Edit (H10): carried (loose, or into a container), worn (the equip rules), given to a person travelling with you
// (one keepsake, by the keepsake rules), left at a place, or picked up from a place. Each move uses the rules that already exist (containers,
// equip, keepsakes, left-at-place); this file only decides which one. Refusals are ctx.fail.

import { stackIn, refuseBound, refuseLeft, receiverArg } from './stacks.js';
import { leftAt, pickUpAt } from './left-move.js';
import { storedPlace } from './place-resolve.js';
import { containerEdit } from './edit-parts/container-edit.js';
import { giveAway } from './edit-parts/keepsake-edit.js';
import { personNamed } from './keepsake-people.js';
import { contentsOf } from './container-holder.js';
import { BAG_PLACE } from './state.js';

// (H22) Makes `owner` the owner of a stack and of everything in or on it; a thing that changes hands is no longer worn.
function adopt(inv, stack, owner) {
    if (!owner || stack.owner === owner) return;
    for (const held of [stack, ...contentsOf(inv, stack.id)]) {
        held.owner = owner;
        held.equipped = null;
    }
}

// Puts a carried item (taken off a place, or worn, first) loose or into a container; a picked-up item is checked against the nesting rule
// like any other carried item. It becomes the container's owner's, or `owner`'s when loose (H22: a carrier loose with a companion).
function carry(ctx, inv, stack, container, owner, mount = null) {
    // (loaded on a story mount: it leaves any container and is on the mount, its load with it wherever it goes; the mount must be there)
    if (mount !== null) {
        if (!ctx.read('scene')?.mounts?.[mount]) ctx.fail('NOT_FOUND', 'That story mount is not with you any more.');
        const ids = stack.place !== undefined ? pickUpAt(ctx, inv, stack.place, stack.def, stack.qty).stacks : [stack.id];
        for (const id of ids) {
            adopt(inv, inv.stacks[id], 'party');
            Object.assign(inv.stacks[id], { equipped: null, on: mount });
            delete inv.stacks[id].in;
        }
        return ids;
    }
    const to = container ? inv.stacks[container]?.owner : owner === undefined || owner === 'party' ? 'party' : receiverArg(ctx, owner);
    if (stack.place !== undefined) {
        const ids = pickUpAt(ctx, inv, stack.place, stack.def, stack.qty).stacks;
        for (const id of ids) {
            adopt(inv, inv.stacks[id], to);
            if (container) containerEdit(ctx, inv, inv.stacks[id], { container });
        }
        return ids;
    }
    if (stack.equipped !== null && stack.equipped !== BAG_PLACE) stack.equipped = null;
    adopt(inv, stack, to);
    delete stack.on;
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

// Leaves an item at a place (H22: an asset of yours, so it is yours there, or `owner`'s, a companion's, when the Bag put it under their name there), into a carrier already there when `container` names one.
function leave(ctx, inv, stack, written, container, owner) {
    if (stack.equipped !== null && stack.equipped !== BAG_PLACE) ctx.fail('REFUSED', `Take ${inv.defs[stack.def].name} off before you leave it.`);
    if (typeof written !== 'string' || !written.trim()) ctx.fail('INVALID', 'Say where to leave it.');
    const place = storedPlace(ctx, inv, written.trim());
    stack.equipped = null;
    const id = leftAt(ctx, inv, stack, stack.qty, place);
    adopt(inv, inv.stacks[id], owner === undefined ? 'party' : receiverArg(ctx, owner));
    if (container) {
        const box = inv.stacks[container];
        if (!box || box.place !== place || box.id === id) ctx.fail('REFUSED', `That carrier is not at ${place}.`);
        inv.stacks[id].in = box.id;
    }
    return [id];
}

/**
 * Moves the item `stackId` (a stack ID) by `where`: `{ to: 'carried', container? }` (loose, or into a container's ID, '' for loose), `{ to:
 * 'carried', container? }` also picks an item up from its place; `owner`: loose with a companion, H22), `{ to: 'worn', slot? }` (by item.equip: anything can be worn),
 * `{ to: 'give', person }` or `{ to: 'left', place, container? }`. Returns the stack IDs the item is in afterwards.
 */
export function moveItem(ctx, inv, stackId, where) {
    const stack = stackIn(ctx, inv, stackId);
    refuseBound(ctx, inv, stack);
    const container = where.container ? String(where.container) : null;
    if (where.to === 'carried') return carry(ctx, inv, stack, container, where.owner, typeof where.mount === 'string' ? where.mount : null);
    if (where.to === 'worn') {
        if (stack.place !== undefined) ctx.fail('REFUSED', 'Pick it up before you wear it.');
        adopt(inv, stack, 'party');
        // (the game's Wear path: no slot is needed and nothing is put away, H26)
        ctx.call('item.equip', { stack: stack.id, ...(where.slot ? { slot: where.slot } : {}) });
        return [stack.id];
    }
    if (where.to === 'give') return give(ctx, inv, stack, where.person);
    if (where.to === 'left') return leave(ctx, inv, stack, where.place, container, where.owner);
    return ctx.fail('INVALID', 'Say where the item goes.');
}
