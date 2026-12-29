// A cart or mount the story puts inside something you carry ("where: stored inside Void"; rule mark `mountStowed`; owner, 29 Dec: the cart was read as left at a
// place called that, and all its load was out of reach): it is with the party still, and the words say where.

import { resolveDef } from '../names.js';
import { carrierOf } from '../../inventory/carrier-of.js';
import { contentsOf } from '../../inventory/container-holder.js';
import { stacksOf } from '../../inventory/stacks.js';

const INSIDE = /^\s*(?:(?:safely|now|still)\s+)?(?:(?:stored|stowed|packed|tucked|kept|held|put|drawn|pulled|carried|resting|waiting)\s+(?:(?:away|safely|whole)\s+)?)?(?:in|inside|into|within)\s+(?:(?:the|your|my|his|her|their)\s+)?([^,;.()]+)/iu;

/** "with the party (inside Void)" when `where` names a container the party carries, else null. */
export function stowedWhere(ctx, where) {
    if (typeof where !== 'string' || ctx.carrier?.rules?.includes('mountStowed') !== true) return null;
    const named = where.match(INSIDE)?.[1]?.replace(/^\p{L}+['’]s\s+/u, '').trim();
    if (!named) return null;
    let inv = null;
    try { inv = ctx.read('inventory'); } catch { return null; }
    if (!inv?.defs || !inv.stacks) return null;
    const found = resolveDef(inv, named);
    if (found.status !== 'found') return null;
    const def = inv.defs[found.id];
    const box = stacksOf(inv, found.id, 'party').some(stack => def.box === true || Boolean(carrierOf(inv, stack)) || contentsOf(inv, stack.id).length > 0);
    return box ? `with the party (inside ${def.name})` : null;
}
