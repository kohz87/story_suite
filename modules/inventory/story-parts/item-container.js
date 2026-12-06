// The container a story line puts its item in (`| in: Pack`, B2 item 1).

import { resolveDef } from '../../scene/names.js';
import { containerNameOf } from '../container-label.js';
import { contentsOf } from '../container-holder.js';
import { depthOf, nestCheck, MAX_NEST } from '../container-nest.js';
import { stacksOf } from '../stacks.js';
import { carrierOf } from '../carrier-of.js';
import { marked } from './shared-marked.js';
import { nearBox } from './item-box-near.js';

// The carried stack of the name that takes the item: one that holds something already, else the first.
// (cartLoad: a name no item has takes the one near item's stack; with several near, the ones that are carriers narrow it)
function stackNamed(inv, written, notDef, near = false) {
    const found = resolveDef(inv, written);
    if (found.status === 'none' && near) {
        const holds = stack => contentsOf(inv, stack.id).length > 0;
        const by = nearBox(inv, written, notDef, id => stacksOf(inv, id, 'party'), holds);
        if (by?.box) return by;
        if (by?.many) {
            const carriers = nearBox(inv, written, notDef, id => stacksOf(inv, id, 'party').filter(stack => carrierOf(inv, stack)), holds);
            return carriers?.box ? carriers : by;
        }
        return null;
    }
    if (found.status !== 'found' || found.id === notDef) return null;
    const held = stacksOf(inv, found.id, 'party');
    return { box: held.find(stack => contentsOf(inv, stack.id).length) ?? held[0] ?? null };
}

/**
 * For a gain of `defId`: null when the line names no container, `{ id }` for the container stack, else `{ reason }` (the item still comes,
 * carried loose).
 */
export function containerForGain(inv, line, defId, ctx = null) {
    const written = containerNameOf(line);
    if (written === null) return null;
    const by = stackNamed(inv, written, defId, marked(ctx, 'cartLoad'));
    if (by?.many) return { reason: `You carry no ${written} to put it in; it could be ${by.many.join(' or ')}, so it is carried loose.` };
    const box = by?.box;
    if (!box) return { reason: `You carry no ${written} to put it in, so it is carried loose.` };
    if (depthOf(inv, box.id) + 1 > MAX_NEST) return { reason: `Items can sit at most ${MAX_NEST} containers deep, so it is carried loose.` };
    return { id: box.id };
}

/** `~ item X | in: Pack`: moves every loose lot of `def` into the container; returns the change in words. */
export function moveIntoContainer(ctx, inv, def, written) {
    const by = stackNamed(inv, written, def.id, marked(ctx, 'cartLoad'));
    if (by?.many) ctx.fail('NOT_FOUND', `You carry no ${written} to put it in; it could be ${by.many.join(' or ')}.`);
    const box = by?.box ?? ctx.fail('NOT_FOUND', `You carry no ${written} to put it in.`);
    const lots = stacksOf(inv, def.id, 'party').filter(stack => stack.equipped === null);
    if (!lots.length) ctx.fail('NOT_FOUND', `There is no loose ${def.name} to put away.`);
    for (const stack of lots) {
        const check = nestCheck(inv, stack.id, box.id);
        if (!check.ok) ctx.fail('REFUSED', check.reason);
        stack.in = box.id;
    }
    return `${def.name} goes into ${inv.defs[box.def].name}`;
}
