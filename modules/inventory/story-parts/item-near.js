// A near item name on `- item` / `~ item` (static rule mark `itemNear`, owner 3 Dec): when no item has the name as written, the one item within the
// line's reach whose name holds every word of it, or whose every word it holds ("Bedroll" → "Waxed-Canvas Bedroll"), compared without case,
// punctuation, hyphens or a plural s. Never for `+ item` (a new item is new). Several such items, or none, leave the line as it was: refused.
// With the later mark `itemNear2` (owner 4 Dec), when no item is near that way, the one item whose name is looser near (looserNames) is taken.

import { looseKey, resolveDef } from '../../scene/names.js';
import { stacksOf, boundId } from '../stacks.js';
import { reachable } from '../reach.js';
import { hereStacks } from './item-here.js';
import { marked } from './shared-marked.js';

const NEAR_RULE = 'itemNear';
const LOOSER_RULE = 'itemNear2';
const wordsOf = name => looseKey(name).replace(/ #.*$/, '').split(' ').filter(Boolean);
const within = (some, all) => some.length > 0 && some.every(word => all.includes(word));

/** Whether two names are near: every word of one is in the other (each as looseKey reads it). */
export function nearNames(a, b) {
    const x = wordsOf(a);
    const y = wordsOf(b);
    return within(x, y) || within(y, x);
}

// A name's words in the order written, each as looseKey reads it (no case, punctuation, stop words or plural s): the last is its head noun.
const orderedWords = name => String(name ?? '').replace(/\([^)]*\)/g, ' ').split(/[^\p{L}\p{N}']+/u).map(word => looseKey(word)).filter(Boolean);

/**
 * Whether two names are looser near (`itemNear2`): the written name's head noun is one of the other's words and they share at least one more
 * ("Soldered Lead Canister", "Lead Sample-Canister"). Sharing most words without the head noun is not enough ("Ridge-Wolf Fangs" are no
 * "Ridge-Wolf Carcasses").
 */
export function looserNames(written, other) {
    const x = [...new Set(orderedWords(written))];
    const y = new Set(orderedWords(other));
    return x.length > 1 && y.has(x.at(-1)) && x.filter(word => y.has(word)).length >= 2;
}

// The items a `-` or `~` line may touch: what you carry (for a loss, only what is yours or a travelling companion's and not bound), and with
// `itemsHere`, what is left where the scene is.
function touchable(ctx, inv, op, defId) {
    const carried = op === '-' ? reachable(ctx, stacksOf(inv, defId)).filter(stack => !boundId(ctx, stack)) : stacksOf(inv, defId);
    return carried.length > 0 || (marked(ctx, 'itemsHere') && hereStacks(ctx, inv, defId).length > 0);
}

/**
 * For a `-`/`~ item` line under the mark whose name is no item's: → { name, from } with the one near item's name, or null (no mark, a `+` line, an
 * exact name, or no near item). Several near items fail NOT_FOUND naming them.
 */
export function nearItem(ctx, inv, op, name) {
    if (op === '+' || !marked(ctx, NEAR_RULE) || resolveDef(inv, name).status !== 'none') return null;
    const labels = id => [inv.defs[id]?.name, ...Object.entries(inv.aliases ?? {}).filter(([, to]) => to === id).map(([alias]) => alias)].filter(Boolean);
    const near = test => Object.keys(inv.defs ?? {}).sort().filter(id => labels(id).some(label => test(name, label)) && touchable(ctx, inv, op, id));
    let ids = near(nearNames);
    if (!ids.length && marked(ctx, LOOSER_RULE)) ids = near(looserNames);
    if (ids.length === 1) return { name: inv.defs[ids[0]].name, from: name };
    if (ids.length > 1) ctx.fail('NOT_FOUND', `There is no ${name} in the inventory; it could be ${ids.map(id => inv.defs[id].name).slice(0, 4).join(' or ')}: write the item's name.`);
    return null;
}
