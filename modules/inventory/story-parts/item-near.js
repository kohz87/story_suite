// A near item name on `- item` / `~ item` (static rule mark `itemNear`, owner 3 Dec): when no item has the name as written, the one item within the
// line's reach whose name holds every word of it, or whose every word it holds ("Bedroll" → "Waxed-Canvas Bedroll"), compared without case,
// punctuation, hyphens or a plural s. Never for `+ item` (a new item is new). Several such items, or none, leave the line as it was: refused.
// With none, the rule mark `itemHead` (owner, 15 Dec: "- item Iron throwing-spikes" left six "Balanced throwing-spikes" in the Bag) takes the one
// item in reach whose name ends on the same word; several are refused naming them, as above.

import { resolveDef } from '../../scene/names.js';
import { stacksOf, boundId } from '../stacks.js';
import { reachable } from '../reach.js';
import { hereStacks } from './item-here.js';
import { marked } from './shared-marked.js';
import { nearNames, sameHead } from './near-names.js';
import { storedStacks } from './item-stored.js';
import { lotsFor } from './item-lots.js';

export { nearNames } from './near-names.js';

const NEAR_RULE = 'itemNear';
const HEAD_RULE = 'itemHead';

// The items a `-` or `~` line may touch: what you carry (for a loss, only what is yours or a travelling companion's and not bound), and with
// `itemsHere`, what is left where the scene is.
function touchable(ctx, inv, op, defId) {
    const carried = op === '-' ? reachable(ctx, stacksOf(inv, defId)).filter(stack => !boundId(ctx, stack)) : stacksOf(inv, defId);
    return carried.length > 0 || (marked(ctx, 'itemsHere') && hereStacks(ctx, inv, defId).length > 0) || (op === '~' && marked(ctx, 'cartLoad') && storedStacks(ctx, inv, defId).length > 0);
}

/**
 * For a `-`/`~ item` line under the mark whose name is no item's: → { name, from } with the one near item's name, or null (no mark, a `+` line, an
 * exact name, or no near item). Several near items fail NOT_FOUND naming them.
 */
export function nearItem(ctx, inv, op, name, line = null) {
    if (op === '+' || !marked(ctx, NEAR_RULE) || resolveDef(inv, name).status !== 'none') return null;
    const labels = id => [inv.defs[id]?.name, ...Object.entries(inv.aliases ?? {}).filter(([, to]) => to === id).map(([alias]) => alias)].filter(Boolean);
    const all = Object.keys(inv.defs ?? {}).sort().filter(id => labels(id).some(label => nearNames(name, label)));
    const touched = all.filter(id => touchable(ctx, inv, op, id));
    // (itemLots: with none of those, what a loss's `from:` names or a mount standing there holds)
    const ids = touched.length || op !== '-' || line === null || !marked(ctx, 'itemLots') ? touched : all.filter(id => lotsFor(ctx, inv, line, id, []).length > 0);
    const one = ids.length || !marked(ctx, HEAD_RULE) ? ids : Object.keys(inv.defs ?? {}).sort().filter(id => sameHead(name, inv.defs[id]?.name) && touchable(ctx, inv, op, id));
    if (one.length === 1) return { name: inv.defs[one[0]].name, from: name };
    if (one.length > 1) ctx.fail('NOT_FOUND', `There is no ${name} in the inventory; it could be ${one.map(id => inv.defs[id].name).slice(0, 4).join(' or ')}: write the item's name.`);
    return null;
}
