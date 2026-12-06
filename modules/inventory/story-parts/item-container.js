// The container a story line puts its item in (`| in: Pack`, B2 item 1).

import { resolveDef } from '../../scene/names.js';
import { containerNameOf } from '../container-label.js';
import { contentsOf } from '../container-holder.js';
import { depthOf, nestCheck, MAX_NEST } from '../container-nest.js';
import { stacksOf } from '../stacks.js';
import { notAway } from '../mount-reach.js';
import { marked } from './shared-marked.js';
import { nearBox } from './item-box-near.js';

// The carried stack of the name that takes the item: one that holds something already, else the first.
// (cartLoad: a name no item has takes the one near item's stack; several near ones are named in the reason)
function stackNamed(inv, written, notDef, near = false, ctx = null) {
    // (cartLoad: what is on a stabled mount, a bag on it too, is out of reach)
    const carried = id => (near ? notAway(ctx, inv, stacksOf(inv, id, 'party')) : stacksOf(inv, id, 'party'));
    const found = resolveDef(inv, written);
    if (found.status === 'none' && near) {
        const holds = stack => contentsOf(inv, stack.id).length > 0;
        const by = nearBox(inv, written, notDef, carried, holds);
        return by;
    }
    if (found.status !== 'found' || found.id === notDef) return null;
    const held = carried(found.id);
    return { box: held.find(stack => contentsOf(inv, stack.id).length) ?? held[0] ?? null };
}

/**
 * For a gain of `defId`: null when the line names no container, `{ id }` for the container stack, else `{ reason }` (the item still comes,
 * carried loose).
 */
export function containerForGain(inv, line, defId, ctx = null) {
    const written = containerNameOf(line);
    if (written === null) return null;
    const by = stackNamed(inv, written, defId, marked(ctx, 'cartLoad'), ctx);
    if (by?.many) return { reason: `You carry no ${written} to put it in; it could be ${by.many.join(' or ')}, so it is carried loose.` };
    const box = by?.box;
    if (!box) return { reason: `You carry no ${written} to put it in, so it is carried loose.` };
    if (depthOf(inv, box.id) + 1 > MAX_NEST) return { reason: `Items can sit at most ${MAX_NEST} containers deep, so it is carried loose.` };
    return { id: box.id };
}

/** `~ item X | in: Pack`: moves every loose lot of `def` into the container; returns the change in words. */
export function moveIntoContainer(ctx, inv, def, written) {
    const by = stackNamed(inv, written, def.id, marked(ctx, 'cartLoad'), ctx);
    if (by?.many) ctx.fail('NOT_FOUND', `You carry no ${written} to put it in; it could be ${by.many.join(' or ')}.`);
    const box = by?.box ?? ctx.fail('NOT_FOUND', `You carry no ${written} to put it in.`);
    const lots = (marked(ctx, 'cartLoad') ? notAway(ctx, inv, stacksOf(inv, def.id, 'party')) : stacksOf(inv, def.id, 'party')).filter(stack => stack.equipped === null);
    if (!lots.length) ctx.fail('NOT_FOUND', `There is no loose ${def.name} to put away.`);
    for (const stack of lots) {
        const check = nestCheck(inv, stack.id, box.id);
        if (!check.ok) ctx.fail('REFUSED', check.reason);
        stack.in = box.id;
        // (a stack put in a bag is no longer on a mount or at a place: the bag says where it is)
        delete stack.on;
    }
    return `${def.name} goes into ${inv.defs[box.def].name}`;
}
