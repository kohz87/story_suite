// One animal or cart is one entry (rule mark oneMount, owner, 14 Dec: the narrator wrote "+ item Brown mule | mount" and "+ mount Brown mule", so the Bag
// and the carry limit had the mule twice): the item of yours that a `+ mount` or `~ mount` line names is that mount, and its load goes onto it.

import { foldKey } from '../../../core/text.js';
import { mountCarry } from '../../inventory/carrier-names.js';
import { mountKind } from '../../inventory/mount-name.js';

/** The one mount or cart of yours that the Bag holds as an item of this name, `{ stack, place, kind, carry }` (`place`: where it was left, or null; `kind`: the one its name says, or null; `carry`: a number set by hand, else null), or null. */
export function itemMount(ctx, name) {
    if (ctx.cause !== 'story' || !ctx.carrier?.rules?.includes('oneMount')) return null;
    const inv = ctx.read('inventory');
    const found = Object.values(inv?.stacks ?? {}).filter(stack => stack.mount === true && foldKey(inv.defs?.[stack.def]?.name) === foldKey(name));
    const [stack] = found;
    // (a companion's, or two of a name: left as they are, nothing says which is meant)
    if (found.length !== 1 || stack.qty !== 1 || (stack.owner ?? 'party') !== 'party' || stack.bound !== undefined) return null;
    const usual = mountCarry(inv.defs[stack.def].name) ?? 40;
    return { stack: stack.id, place: stack.place ?? null, kind: mountKind(inv.defs[stack.def].name), carry: Number.isSafeInteger(stack.carry) && stack.carry !== usual ? stack.carry : null };
}
