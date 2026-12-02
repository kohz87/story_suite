// Putting something on (H26, no slots): anything under a person's Equipment is simply worn or held by them, any items, any number. A stack
// worn is filed under the place its slot word names when it has one (so an older chat's stacks keep the places they had), else under
// WORN_PLACE; the place is never shown and no rule reads it. Nothing is put away to make room, and no kind or slot is needed.

import { capitalize } from '../../scene/domains/common.js';
import { slotWordOf, placeOf } from '../gear.js';
import { nonBlank } from '../state.js';
import { ownerSaid } from '../validate.js';
import { stackIn, refuseBound, refuseLeft, told } from '../stacks.js';

/** The place a worn stack with no slot word is filed under. */
export const WORN_PLACE = 'worn';

/**
 * Where `stack` (of `def`) is filed when worn: the place `slot` (else its def's slot) names, an accessory in the first free of its two places;
 * WORN_PLACE when neither names one.
 */
export function wearPlace(inv, stack, def, slot) {
    const named = slotWordOf(slot ?? def.slot);
    if (!named) return WORN_PLACE;
    if (named !== 'accessory') return placeOf(named);
    const taken = key => Object.values(inv.stacks).some(other => other.owner === stack.owner && other.id !== stack.id && other.equipped === key);
    return ['accessory-1', 'accessory-2'].find(key => !taken(key)) ?? 'accessory-1';
}

/** `inventory.equip { stack, slot? }`: the stack is worn by its owner (out of any container), at `slot` when one is given. */
export function putOn(ctx, payload = {}) {
    const inv = ctx.draft('inventory');
    const stack = stackIn(ctx, inv, payload.stack);
    refuseLeft(ctx, inv, stack);
    const def = inv.defs[stack.def];
    const said = payload.slot ?? def.slot;
    const where = nonBlank(said) ? said.trim() : WORN_PLACE;
    if (stack.equipped === where) ctx.fail('REFUSED', `${def.name} is already equipped.`);
    // (a bound piece worn already stays where it is)
    if (stack.equipped !== null) refuseBound(ctx, inv, stack);
    stack.equipped = where;
    delete stack.in;   // (worn, it is no longer in a container)
    return {
        summary: `${capitalize(ownerSaid(ctx, stack.owner))} equips ${def.name}${where === WORN_PLACE ? '' : ` (${where})`}.`,
        data: { stack: stack.id, def: def.id, slot: where, replaced: null },
        narrate: told(ctx),
    };
}
