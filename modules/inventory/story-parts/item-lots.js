// Which lots of an item a story line means (static rule mark `itemLots`, owner 12 Dec): a thing can lie in several stacks (loose, in a bag, on a mount, with
// a companion, or two in one bag with different notes), while the prompt tells the ones that lie together as one. One rule for `- item` and `~ item`: the
// lots the line names first (`from:`, `in:` or `on:` a person, a bag, a mount or a place), then yours before a companion's, then loose before packed.

import { foldKey } from '../../../core/text.js';
import { labelOf } from '../../scene/domains/common.js';
import { cleanName, trimText } from '../../scene/names.js';
import { personNamed } from '../keepsake-people.js';
import { holderOf, contentsOf } from '../container-holder.js';
import { samePlace } from '../reach.js';
import { condOf, MAX_NOTE } from '../state.js';
import { boundId } from '../stacks.js';
import { standFinder } from '../mount-away.js';
import { nearNames } from './near-names.js';
import { storedStacks } from './item-stored.js';

const saidNames = line => ['from', 'in', 'on'].map(label => cleanName(labelOf(line, label) ?? '')).filter(Boolean);

// `stacks` in the order a line takes them.
function inOrder(ctx, inv, stacks, line) {
    if (stacks.length < 2) return stacks;
    const said = saidNames(line);
    const people = new Set(said.map(name => personNamed(ctx, name)?.id).filter(Boolean));
    const stand = standFinder(ctx, inv);
    const named = stack => {
        if (people.has(stack.owner)) return true;
        const holder = holderOf(inv, stack);
        const where = [holder === null ? '' : inv.defs[inv.stacks[holder].def]?.name ?? '', stand(stack)?.name ?? ''].filter(Boolean);
        return said.some(name => where.some(box => nearNames(name, box)) || (stack.place !== undefined && samePlace(stack.place, name)));
    };
    const rank = new Map(stacks.map(stack => [stack, [
        named(stack) ? 0 : 1, stack.equipped === null ? 0 : 1, (stack.owner ?? 'party') === 'party' ? 0 : 1, holderOf(inv, stack) === null && stack.on === undefined ? 0 : 1,
    ]]));
    return [...stacks].sort((a, b) => {
        const [x, y] = [rank.get(a), rank.get(b)];
        const at = x.findIndex((value, i) => value !== y[i]);
        return at < 0 ? (a.id < b.id ? -1 : 1) : x[at] - y[at];
    });
}

// Whether a mount's `where` text names the place the scene is at, or the one around it ("beside the hay-shed on Oxbow Court's green" at "Oxbow Court / Green").
const wordsOf = text => foldKey(text).replace(/['’]s(?![\p{L}\p{N}])/gu, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(' ');
function standsHere(ctx, where) {
    let scene = null;
    try { scene = ctx.read('scene'); } catch { return false; }
    const text = ` ${wordsOf(where)} `;
    return String(scene?.place?.name ?? '').split(' / ').map(part => wordsOf(part).replace(/^the\s+/, '')).some(part => part.length > 3 && text.includes(` ${part} `));
}

/**
 * The lots a `- item` line takes from, in order. `within`: those in its reach. What is stored at the place its `from:` names comes first; with nothing in
 * reach, the load of a mount standing where the scene is.
 */
export function lossLots(ctx, inv, line, defId, within) {
    const free = storedStacks(ctx, inv, defId).filter(row => !boundId(ctx, row.stack));
    const from = cleanName(labelOf(line, 'from') ?? '');
    const there = from ? free.filter(row => samePlace(row.place, from)).map(row => row.stack) : [];
    if (there.length) return [...there, ...inOrder(ctx, inv, within.filter(stack => !there.includes(stack)), line)];
    if (within.length) return inOrder(ctx, inv, within, line);
    return free.filter(row => row.stack.place === undefined && standsHere(ctx, row.place)).map(row => row.stack);
}

/**
 * The one stack a `~ item` line's note or count is for, out of `held`: the first lot in order, with the lots that lie with it and read as one joined into it
 * (their counts added, their notes kept together). Pieces that do not stack, and carriers, stay apart: null when the line cannot say which.
 */
export function lotMeant(ctx, inv, def, held, line) {
    const [first, ...others] = inOrder(ctx, inv, held, line);
    if (!def.stack || [first, ...others].some(stack => stack.mount === true || contentsOf(inv, stack.id).length > 0)) return null;
    const key = stack => JSON.stringify([stack.owner ?? 'party', stack.equipped, holderOf(inv, stack), stack.on ?? null, stack.place ?? null, stack.key === true, stack.bound ?? null, condOf(stack, inv)]);
    const same = others.filter(stack => key(stack) === key(first));
    const notes = [...new Set([first, ...same].map(stack => stack.note).filter(Boolean))];
    for (const stack of same) {
        first.qty += stack.qty;
        if (stack.story === true) first.story = true;
        delete inv.stacks[stack.id];
    }
    if (same.length) first.note = trimText(notes.join('; '), MAX_NOTE);
    return first;
}
