// Where a stack on a story mount stands, for a story line (static rule mark `cartLoad`): read from the chat's state, the party's names as the chat holds
// them (a persona rename never changes what a Re-read decides). Nothing is asked of a chat with no stack on a mount.

import { standsOf, standOf } from './mount-load.js';

/** `stack => stand | null` for many stacks at once; `held` the inventory when the caller has it (a draft), else it is read. */
export function standFinder(ctx, held = null) {
    let inv = held;
    let scene = null;
    try { inv ??= ctx.read('inventory'); } catch { return () => null; }
    if (!inv || !Object.values(inv.stacks ?? {}).some(each => typeof each.on === 'string')) return () => null;
    try { scene = ctx.read('scene'); } catch { return () => null; }
    const stands = standsOf({ domains: { scene } }, (name, args) => ctx.query(name, args), true);
    return stack => standOf(inv, stands, stack);
}
