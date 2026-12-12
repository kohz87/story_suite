// Which lots of an item a story line means (static rule mark `itemLots`, owner 12 Dec): a thing can lie in several stacks (loose, in a bag, on a mount, with
// a companion, or two in one bag with different notes), while the prompt tells the ones that lie together as one. One rule for `- item` and `~ item`: the
// lots the line names first (`from:` a person, a place, a bag or a mount; `in:` or `on:` a bag or a mount), then yours before a companion's, then loose
// before packed. Stacks are never joined here, so a deleted reply leaves every other reply's loss as it was.

import { foldKey } from '../../../core/text.js';
import { labelOf } from '../../scene/domains/common.js';
import { cleanName } from '../../scene/names.js';
import { personNamed } from '../keepsake-people.js';
import { holderOf, contentsOf } from '../container-holder.js';
import { samePlace, namesPlace } from '../reach.js';
import { condOf } from '../state.js';
import { boundId } from '../stacks.js';
import { standFinder } from '../mount-away.js';
import { nearNames } from './near-names.js';
import { storedStacks } from './item-stored.js';

const said = (line, label) => cleanName(labelOf(line, label) ?? '');

// `stack => 0 | 1 | 2`: the line names where the stack lies by its exact name, by a near one, or not at all.
function naming(ctx, inv, line, labels = ['from', 'in', 'on']) {
    const names = labels.map(label => said(line, label)).filter(Boolean);
    if (!names.length) return () => 2;
    // (`on: Wren` is who it was used on, not whose it is)
    const person = labels.includes('from') && said(line, 'from') ? personNamed(ctx, said(line, 'from'))?.id ?? null : null;
    const stand = standFinder(ctx, inv);
    return stack => {
        if (person !== null && stack.owner === person) return 0;
        const holder = holderOf(inv, stack);
        const boxes = [holder === null ? null : inv.defs[inv.stacks[holder].def]?.name, stand(stack)?.name].filter(Boolean);
        if (names.some(name => boxes.some(box => foldKey(box) === foldKey(name)))) return 0;
        return names.some(name => boxes.some(box => nearNames(name, box))) ? 1 : 2;
    };
}

// `stacks` in the order a line takes them.
function inOrder(ctx, inv, stacks, line) {
    if (stacks.length < 2) return stacks;
    const named = naming(ctx, inv, line);
    const rank = new Map(stacks.map(stack => [stack, [
        named(stack), stack.equipped === null ? 0 : 1, (stack.owner ?? 'party') === 'party' ? 0 : 1, holderOf(inv, stack) === null && stack.on === undefined ? 0 : 1,
    ]]));
    return [...stacks].sort((a, b) => {
        const [x, y] = [rank.get(a), rank.get(b)];
        const at = x.findIndex((value, i) => value !== y[i]);
        return at < 0 ? (a.id < b.id ? -1 : 1) : x[at] - y[at];
    });
}

// Whether a mount's `where` words name the place the scene is at, or was at when the reply began.
function standsHere(ctx, where) {
    let now = null;
    let start = null;
    try { now = ctx.read('scene'); } catch { now = null; }
    try { start = ctx.carrier?.atStart?.('scene') ?? null; } catch { start = null; }
    return [now, start].some(scene => namesPlace(where, scene?.place?.name ?? ''));
}

// Whether `written` is the stored place's own name: the whole of it, or its last part ("Crown Keep" for "Highmark / Crown Keep").
const isPlace = (place, written) => [place, String(place).split(' / ').at(-1)].some(name => foldKey(name).replace(/^the\s+/, '') === foldKey(written).replace(/^the\s+/, ''));

/**
 * The lots a line takes or changes, in order. `within`: those in its reach as the older rules have it. First what is stored at the place its `from:` names
 * and the load it names on a mount standing where the scene is; with nothing in reach, a store inside the named place, or any such mount's load.
 */
export function lotsFor(ctx, inv, line, defId, within) {
    const free = storedStacks(ctx, inv, defId).filter(row => !boundId(ctx, row.stack));
    const from = said(line, 'from');
    const named = naming(ctx, inv, line);
    const halted = free.filter(row => row.stack.place === undefined && standsHere(ctx, row.place)).map(row => row.stack);
    const first = new Set([...(from ? free.filter(row => isPlace(row.place, from)).map(row => row.stack) : []), ...inOrder(ctx, inv, halted.filter(stack => named(stack) < 2), line)]);
    if (first.size) return [...first, ...inOrder(ctx, inv, within.filter(stack => !first.has(stack)), line)];
    if (within.length) return inOrder(ctx, inv, within, line);
    const inside = from ? free.filter(row => samePlace(row.place, from)).map(row => row.stack) : [];
    return inside.length ? inside : inOrder(ctx, inv, halted, line);
}

/** Whether a `~ item … | in:` or `on:` line with a new note or count names lots that lie there already, so nothing moves; a count of all there is moves them. */
export function liesThere(ctx, inv, defId, line, qty) {
    const named = naming(ctx, inv, line, ['in', 'on']);
    const all = Object.values(inv.stacks).filter(stack => stack.def === defId && stack.place === undefined);
    return all.some(stack => named(stack) < 2) && (qty === null || qty < all.reduce((sum, stack) => sum + stack.qty, 0));
}

/**
 * The stacks a `~ item` line's note or count is for, out of `held` (in order): the first, with those that lie with it and read as one. Pieces that do not
 * stack, and carriers, are each their own: only one the line names; null when it cannot say which.
 */
export function lotsMeant(ctx, inv, def, held, line) {
    const [first, ...others] = held;
    const key = stack => JSON.stringify([stack.owner ?? 'party', stack.equipped, holderOf(inv, stack), stack.on ?? null, stack.place ?? null, stack.key === true, stack.bound ?? null, condOf(stack, inv)]);
    const group = [first, ...others.filter(stack => key(stack) === key(first))];
    if (def.stack && !group.some(stack => stack.mount === true || contentsOf(inv, stack.id).length > 0)) return group;
    return group.length === 1 && naming(ctx, inv, line)(first) < 2 ? group : null;
}
