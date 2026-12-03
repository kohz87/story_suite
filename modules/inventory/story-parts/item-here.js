// What the story's item lines reach where the scene is now (owner, 3 Dec: a handcart left at the cave was mended there): the things left at
// that place, a cart or mount named as one (a handcart, a mule, a wagon) without "| mount", and `~ item X | mount` making a thing you have one.

import { mountCarry } from '../carrier-names.js';
import { samePlace } from '../reach.js';
import { stacksOf } from '../stacks.js';
import { makeMounts } from './item-carrier.js';

/**
 * The stacks of a def left at the place the scene is at now (or one inside it), in ID order: within reach of a story line that changes or uses
 * them there (owner, 3 Dec: the handcart left at the cave was mended there, and the meat at the cave was eaten there).
 */
export function hereStacks(ctx, inv, defId) {
    let scene = null;
    try { scene = ctx.read('scene'); } catch { scene = null; }
    const now = scene?.place?.name ?? '';
    return Object.values(inv.stacks).filter(stack => stack.def === defId && stack.place !== undefined && samePlace(now, stack.place))
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Whether a name is a cart's or a mount's by its head noun (handcart, cart, wagon, mule, mare…): "Horse feed" is not. */
export const cartByName = name => mountCarry(name) !== null;

/** `~ item X | mount`: makes what you have of X (carried, else left where the scene is) a mount or cart with its kind's number; the change in words. */
export function mountHere(ctx, inv, def) {
    const carried = stacksOf(inv, def.id);
    const held = carried.length ? carried : hereStacks(ctx, inv, def.id);
    if (!held.length) ctx.fail('NOT_FOUND', `There is no ${def.name} in the inventory.`);
    makeMounts(inv, held.map(stack => stack.id), def.name);
    return `${def.name} is a mount or cart (adds ${inv.stacks[held[0].id].carry} to the carry limit while it travels with you)`;
}
