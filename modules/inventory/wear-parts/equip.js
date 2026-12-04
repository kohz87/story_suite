// Puts a stack on for its owner (`item.equip`; H26 no slots: anything can be worn, with no slot needed and nothing put away).

import { ownerNameIn } from '../../scene/domains/common.js';
import { stackIn, refuseBound } from '../stacks.js';
import { wearPlace } from './put-on.js';

// `item.equip { stack, owner?, slot?, transfer? }`: the reader's Wear and the Bag's Equipment use it; the item must belong to `owner`. Where
// it is filed is wearPlace's (a slot word, an older chat's, keeps its place; anything else is simply worn).
export function itemEquip(ctx, payload) {
    let inv = ctx.draft('inventory');
    let stack = stackIn(ctx, inv, payload.stack);
    const def = inv.defs[stack.def];
    // (a bound piece is not handed to anyone else, and, once worn, not moved: inventory.equip says so)
    if (payload.owner !== undefined && payload.owner !== stack.owner) refuseBound(ctx, inv, stack);
    // `transfer: true` (the item Edit): hand it to `owner` first. It is one command, so a refusal below leaves it where it was (all or nothing).
    let handed = false;
    if (payload.owner !== undefined && payload.owner !== stack.owner && payload.transfer === true) {
        const moved = ctx.call('inventory.transfer', { stack: stack.id, to: payload.owner });
        inv = ctx.draft('inventory');
        stack = stackIn(ctx, inv, moved?.data?.stack ?? stack.id);
        handed = true;
    }
    if (payload.owner !== undefined && payload.owner !== stack.owner) ctx.fail('REFUSED', `${def.name} is not ${ownerNameIn(ctx, payload.owner)}'s.`);
    const where = wearPlace(inv, stack, def, payload.slot);
    const out = ctx.call('inventory.equip', { stack: stack.id, slot: where });
    return { ...out, data: { ...(out.data ?? {}), owner: stack.owner, place: where, ...(handed ? { handed: true } : {}) } };
}
