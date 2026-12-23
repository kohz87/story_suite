// What the story's item lines reach where the scene is now (owner, 3 Dec: a handcart left at the cave was mended there): the things left at
// that place, a cart or mount named as one (a handcart, a mule, a wagon) without "| mount", and `~ item X | mount` making a thing you have one.

import { mountCarry } from '../carrier-names.js';
import { samePlace, atPlace } from '../reach.js';
import { stacksOf } from '../stacks.js';
import { makeMounts } from './item-carrier.js';
import { marked } from './shared-marked.js';
import { standFinder } from '../mount-away.js';

/**
 * The stacks of a def left at the place the scene is at now (or one inside it), in ID order: within reach of a story line that changes or uses
 * them there (owner, 3 Dec: the handcart left at the cave was mended there, and the meat at the cave was eaten there).
 */
export function hereStacks(ctx, inv, defId) {
    // (itemsHere3: or where the reply began, for a reply that moves on)
    const orStart = marked(ctx, 'itemsHere3');
    const stand = standFinder(ctx, inv);
    // (what is on a stabled mount is left where the mount is)
    const here = stack => (stack.place !== undefined ? atPlace(ctx, stack.place, orStart) : stand(stack)?.withParty === false && atPlace(ctx, stand(stack).reach ?? stand(stack).place, orStart));
    return Object.values(inv.stacks).filter(stack => stack.def === defId && here(stack))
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

/** Where your own cart or mount of a def stands, at the scene's place or the one the reply began at, else null (owner, 3 Dec: the cart named again as the party moves on is the one at camp, not a second). */
export function cartLeftAt(ctx, inv, defId) {
    const stack = Object.values(inv.stacks).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
        .find(each => each.def === defId && each.mount === true && typeof each.place === 'string' && (each.owner ?? 'party') === 'party' && atPlace(ctx, each.place, true));
    return stack?.place ?? null;
}
