// Finding the stack an id means, a short-stock message and the stacks of a def.

import { itemText } from '../validate.js';
import { takeOrder } from './shared-order.js';

export function stackIn(ctx, inv, id) {
    const stack = typeof id === 'string' ? inv.stacks[id] : null;
    if (!stack) ctx.fail('NOT_FOUND', 'That item is no longer in the inventory.');
    return stack;
}

export function shortOf(name, have) {
    return have === 0 ? `There is no ${name} left.` : `There is only ${itemText(name, have)} left.`;
}

// The carried stacks of a def: what was left at a place is not there to be used, lost, worn or merged.
export function stacksOf(inv, defId, owner = null) {
    return Object.values(inv.stacks).filter(stack => stack.def === defId && stack.place === undefined && (owner === null || stack.owner === owner)).sort(takeOrder);
}

export function refuseLeft(ctx, inv, stack) {
    if (stack.place !== undefined) ctx.fail('REFUSED', `${inv.defs[stack.def]?.name ?? 'That item'} was left at ${stack.place}; pick it up first.`);
}
