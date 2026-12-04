// The reader's own hand-over of an item to a person and back (the Bag's Edit): `inventory.give { stack, person }` turns one of the item into
// that person's NPC State keepsake, and `inventory.takeBack { person, name }` turns the keepsake into your item again.

import { byReader } from '../edit-parts/carry.js';
import { giveAway, takeBack } from '../edit-parts/keepsake-edit.js';
import { personNamed, keepsakeNamed } from '../keepsake-people.js';
import { stackIn, refuseBound, refuseLeft } from '../stacks.js';
import { readerCarry } from '../lines.js';
import { TOLD } from './wallet.js';

// The person the payload names (ID or name), or a refusal.
function personArg(ctx, written) {
    return personNamed(ctx, written) ?? ctx.fail('NOT_FOUND', 'NPC State has no one by that name.');
}

const told = (summary, data) => ({ summary, data: { edit: true, ...data, told: TOLD.editKit }, narrate: true });

export function createKeepsakeCommands(env) {
    return {
        'inventory.give'(ctx, payload = {}) {
            byReader(ctx);
            const inv = ctx.draft('inventory');
            const stack = stackIn(ctx, inv, payload.stack);
            refuseBound(ctx, inv, stack);
            refuseLeft(ctx, inv, stack);
            const person = personArg(ctx, payload.person);
            const keepsake = giveAway(ctx, inv, stack, person);
            return told(`You give ${keepsake.name} to ${person.name}.`, { person: person.id, name: keepsake.name, stack: stack.id });
        },
        'inventory.takeBack'(ctx, payload = {}) {
            byReader(ctx);
            const inv = ctx.draft('inventory');
            const person = personArg(ctx, payload.person);
            const kept = keepsakeNamed(person, String(payload.name ?? '')) ?? ctx.fail('NOT_FOUND', `${person.name} has no keepsake by that name.`);
            // (held to what you can carry, as the reader's other additions are)
            const { def, stack } = takeBack(ctx, inv, person, kept, env, { before: made => readerCarry(ctx, [{ defId: made.id, qty: 1 }], 'party') });
            return told(`You take ${kept.name} back from ${person.name}.`, { person: person.id, name: kept.name, def: def.id, stack });
        },
    };
}
