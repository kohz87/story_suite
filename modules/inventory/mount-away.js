// Where a stack on a story mount stands, for a story line (static rule mark `cartLoad`): read from the chat's state, the party's names as the chat holds
// them (a persona rename never changes what a Re-read decides) and, under the `mountPlace` mark, the places it knows. Nothing is asked of a chat with no stack on a mount.

import { standsOf, standOf } from './mount-load.js';
import { spotsFor } from './known-spots.js';

/** `stack => stand | null` for many stacks at once; `held` the inventory when the caller has it (a draft), else it is read. */
export function standFinder(ctx, held = null) {
    let inv = held;
    let scene = null;
    try { inv ??= ctx.read('inventory'); } catch { return () => null; }
    if (!inv || !Object.values(inv.stacks ?? {}).some(each => typeof each.on === 'string')) return () => null;
    try { scene = ctx.read('scene'); } catch { return () => null; }
    const stands = standsOf({ domains: { scene } }, (name, args) => ctx.query(name, args), true, spotsFor(ctx, inv));
    // (`townReach`: the mounts a line is read with as if they were with the party, mount-town.js; `place` stays where they stand)
    if (ctx.townReach) return stack => { const at = standOf(inv, stands, stack); return at && ctx.townReach.has(at.key) ? { ...at, withParty: true } : at; };
    return stack => standOf(inv, stands, stack);
}
