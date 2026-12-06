// The reader's Edit of where an item sits (`inventory.edit { stack, container }`, B2 item 1): into a carried container (checked by
// container-nest.js), or out of one when the container is blank. The stack's `in` is the only thing it writes.

import { nestCheck } from '../container-nest.js';
import { BAG_PLACE } from '../state.js';

/** Sets or clears a carried stack's `in`: `payload.container` is the container stack's ID, or blank to take the stack out. */
export function containerEdit(ctx, inv, stack, payload) {
    const to = payload?.container;
    if (to === undefined) return;
    if (to === null || to === '') {
        delete stack.in;
        return;
    }
    // (a bag stays your bag wherever it is; anything else worn is not in a container)
    if (stack.equipped !== null && stack.equipped !== BAG_PLACE) ctx.fail('REFUSED', 'Take it off before putting it in a container.');
    if (inv.stacks[String(to)] && inv.stacks[String(to)].owner !== stack.owner) ctx.fail('REFUSED', 'That container is not carried.');
    const check = nestCheck(inv, stack.id, String(to));
    if (!check.ok) ctx.fail('REFUSED', check.reason);
    stack.in = String(to);
    delete stack.on;
}
