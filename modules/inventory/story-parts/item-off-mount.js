// `+ item X | from: <a mount of the party's>` takes the thing off that mount (static rule mark `townLoad`, owner 23 Dec: it made new ones and left the wagon's where
// they were), wherever the mount stands, as its name says which is meant. No more come than lie there; with none there the line is an ordinary gain, unless
// you have as many already (the line told twice).

import { labelOf } from '../../scene/domains/common.js';
import { cleanName, resolveDef } from '../../scene/names.js';
import { standFinder } from '../mount-away.js';
import { boundId, stacksOf } from '../stacks.js';
import { itemText } from '../validate.js';
import { handOver } from './item-gift.js';
import { linePlace } from './item-place.js';
import { mountSaid } from './item-told-load.js';

const total = stacks => stacks.reduce((sum, stack) => sum + stack.qty, 0);

/**
 * What of the item `name` lies on the mount the gain's `from:` names: `{ name, stacks, have, withParty, short }` (`short`: why fewer than `qty` come, or ''),
 * `{ already }` (the line's result) when none does and as many are where the line puts them, or null.
 */
export function mountHolding(ctx, inv, line, name, qty) {
    const mount = mountSaid(ctx, inv, line, 'from');
    const known = mount ? resolveDef(inv, name) : null;
    if (known?.status !== 'found') return null;
    const def = inv.defs[known.id];
    const stand = standFinder(ctx, inv);
    const all = Object.values(inv.stacks).filter(stack => stack.def === def.id && (stack.owner ?? 'party') === 'party' && !boundId(ctx, stack));
    // (loose on it before what is in a bag there)
    const stacks = all.filter(stack => stand(stack)?.key === mount.key).sort((a, b) => (a.in ? 1 : 0) - (b.in ? 1 : 0) || (a.id < b.id ? -1 : 1));
    if (stacks.length) {
        const have = total(stacks);
        return { name: mount.name, stacks, have, withParty: stand(stacks[0]).withParty, short: have < qty ? `There is only ${itemText(def.name, have)} on ${mount.name}` : '' };
    }
    if (cleanName(labelOf(line, 'to') ?? '')) return null;
    const down = linePlace(ctx, inv, { ...line, op: '-' });
    const there = down === null ? stacksOf(inv, def.id, 'party') : all.filter(stack => stack.place === down);
    return total(there) >= qty ? { already: { summary: `${def.name} is already ${down === null ? 'with you' : `at ${down}`}.`, data: { def: def.id }, narrate: false } } : null;
}

/** Takes `qty` of what mountHolding found off the mount, into the container `holder` or loose: `{ taken, stacks }`, the IDs that hold it now. `join` false: apart from what you carry (it goes on to another mount or a companion's bag). */
export function takeOff(ctx, inv, load, qty, holder, join = true) {
    const ids = [];
    let left = Math.min(qty, load.have);
    const taken = left;
    for (const stack of load.stacks) {
        if (!left) break;
        // (replayed after a delete, with the pile gone the whole change is left off: nothing is made of a thing that is not there)
        ctx.whileSame?.('inventory', `/stacks/${stack.id}/def`);
        const n = Math.min(left, stack.qty);
        ids.push(handOver(ctx, inv, stack, n, 'party', holder, join));
        left -= n;
    }
    return { taken, stacks: [...new Set(ids)] };
}
