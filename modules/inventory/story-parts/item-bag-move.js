// Things put into a bag you carry and taken out of it, as the story often writes them (static rule mark `bagMoves`; owner, 29 Dec): "- item War bow | to: Void" was read as
// the bow given away and lost, and "+ item Flour | qty: 3 | from: Void" made three more beside the three in there.

import { labelOf } from '../../scene/domains/common.js';
import { cleanName, resolveDef } from '../../scene/names.js';
import { carrierOf } from '../carrier-of.js';
import { contentsOf } from '../container-holder.js';
import { nestCheck } from '../container-nest.js';
import { personNamed } from '../keepsake-people.js';
import { notAway } from '../mount-reach.js';
import { reachable } from '../reach.js';
import { boundId, stacksOf } from '../stacks.js';
import { itemText } from '../validate.js';
import { handOver } from './item-gift.js';
import { linePlace } from './item-place.js';
import { marked } from './shared-marked.js';

const total = stacks => stacks.reduce((sum, stack) => sum + stack.qty, 0);
const numbered = line => labelOf(line, 'qty', 'quantity', 'count') !== null || /\d/.test(String(line.text ?? ''));

/** The bag of the party's that the line's `word` label (`to`, `from`) names, by its own name and nobody's: `{ id, name, all }` (`all`: every bag of that name), or null. */
export function bagSaid(ctx, inv, line, word) {
    if (!marked(ctx, 'bagMoves')) return null;
    const written = cleanName(labelOf(line, word) ?? '');
    const known = written ? resolveDef(inv, written) : null;
    if (known?.status !== 'found' || personNamed(ctx, written)) return null;
    const boxes = notAway(ctx, inv, stacksOf(inv, known.id, 'party')).filter(stack => inv.defs[stack.def].box === true || Boolean(carrierOf(inv, stack)) || contentsOf(inv, stack.id).length > 0);
    if (!boxes.length) return null;
    const box = boxes.find(stack => contentsOf(inv, stack.id).length) ?? boxes[0];
    return { id: box.id, name: inv.defs[box.def].name, all: boxes.map(stack => stack.id) };
}

/** The result of `- item X | to: <a bag you carry>`: that many (with no number, all) go into it, worn ones last; null for any other line. */
export function putInBag(ctx, inv, line, name, qty) {
    const bag = line.op === '-' ? bagSaid(ctx, inv, line, 'to') : null;
    const known = bag ? resolveDef(inv, name) : null;
    if (known?.status !== 'found') return null;
    const def = inv.defs[known.id];
    const mine = reachable(ctx, stacksOf(inv, def.id)).filter(stack => (stack.owner ?? 'party') === 'party' && !boundId(ctx, stack) && stack.id !== bag.id);
    const out = mine.filter(stack => !bag.all.includes(stack.in)).sort((a, b) => (a.equipped === null ? 0 : 1) - (b.equipped === null ? 0 : 1) || (a.id < b.id ? -1 : 1));
    if (!out.length) return mine.length ? { summary: `${def.name} is already in ${bag.name}.`, data: { def: def.id }, narrate: false } : null;
    const have = total(out);
    const moved = numbered(line) ? Math.min(qty, have) : have;
    let left = moved;
    for (const stack of out) {
        if (!left) break;
        const check = nestCheck(inv, stack.id, bag.id);
        if (!check.ok) ctx.fail('REFUSED', check.reason);
        const n = Math.min(left, stack.qty);
        ctx.whileSame?.('inventory', `/stacks/${stack.id}/def`);
        handOver(ctx, inv, stack, n, 'party', bag.id, true);
        left -= n;
    }
    return { summary: `${itemText(def.name, moved)} ${moved > 1 ? 'go' : 'goes'} into ${bag.name}.`, data: { def: def.id }, narrate: false };
}

/**
 * What of the item `name` lies in the bag the gain's `from:` names, as mountHolding tells it (item-off-mount.js; `bag` set): `{ name, stacks, have, withParty, short, bag }`,
 * `{ already }` when none does and as many are where the line puts them, or null (an ordinary gain).
 */
export function bagHolding(ctx, inv, line, name, qty) {
    const bag = bagSaid(ctx, inv, line, 'from');
    const known = bag ? resolveDef(inv, name) : null;
    if (known?.status !== 'found') return null;
    const def = inv.defs[known.id];
    const all = Object.values(inv.stacks).filter(stack => stack.def === def.id && (stack.owner ?? 'party') === 'party' && !boundId(ctx, stack));
    const stacks = all.filter(stack => bag.all.includes(stack.in)).sort((a, b) => (a.id < b.id ? -1 : 1));
    const have = total(stacks);
    if (have) return { name: bag.name, stacks, have, withParty: true, short: have < qty ? `There is only ${itemText(def.name, have)} in ${bag.name}` : '', bag: true };
    const down = linePlace(ctx, inv, { ...line, op: '-' });
    const there = down === null ? reachable(ctx, all).filter(stack => stack.place === undefined) : all.filter(stack => stack.place === down);
    return total(there) >= qty ? { already: { summary: `${def.name} is already ${down === null ? 'with you' : `at ${down}`}.`, data: { def: def.id }, narrate: false } } : null;
}
