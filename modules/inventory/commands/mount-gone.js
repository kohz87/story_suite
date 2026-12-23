// `inventory.mountGone { key }`: a story mount's row is being taken away (`- mount`, the Bag's Remove), so what is on it is not lost: with the party it
// becomes the reader's loose items; stabled it is left at the place the mount was stabled at (a whole stack with what is in it, as `left at` does). Another module's command only (the scene's, before it
// deletes the row), so a button never runs it.

import { standsOf } from '../mount-load.js';
import { spotsFor } from '../known-spots.js';
import { storedPlace } from '../place-resolve.js';
import { contentsOf } from '../container-holder.js';

export function createMountGoneCommands() {
    return {
        'inventory.mountGone'(ctx, payload = {}) {
            if (!ctx.caller) ctx.fail('REFUSED', 'What a mount carries is settled by the mount\'s own removal.');
            const key = String(payload.key ?? '');
            const inv = ctx.draft('inventory');
            const load = Object.values(inv.stacks).filter(stack => stack.on === key).sort((a, b) => (a.id < b.id ? -1 : 1));
            if (!load.length) return { summary: 'Nothing was on it.', data: { key, n: 0 }, narrate: false };
            const stand = standsOf({ domains: { scene: ctx.read('scene') } }, (name, args) => ctx.query(name, args), true, spotsFor(ctx, inv)).get(key);
            const place = stand && !stand.withParty ? storedPlace(ctx, inv, stand.place) : null;
            // (each stack's own changes only make sense while it is there: a reply that made one deleted later leaves it out and the mount still goes)
            for (const stack of load) {
                const held = place === null ? [] : contentsOf(inv, stack.id);
                for (const each of [stack, ...held]) {
                    ctx.ifThere('inventory', `/stacks/${each.id}`);
                    if (place !== null) Object.assign(each, { place, equipped: null });
                }
                delete stack.on;
            }
            return { summary: place === null ? `What was on ${stand?.name ?? 'the mount'} is carried loose.` : `What was on ${stand.name} is left at ${place}.`, data: { key, n: load.length, ...(place === null ? {} : { place }) }, narrate: false };
        },
    };
}
