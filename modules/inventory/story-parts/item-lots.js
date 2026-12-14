// Which lots of an item a story line means (static rule mark `itemLots`, owner 12 Dec): a thing can lie in several stacks (loose, in a bag, on a mount, with
// a companion, or two in one bag with different notes), while the prompt tells the ones that lie together as one. One rule for `- item` and `~ item`: the
// lots the line names first (`from:` a person, a place, a bag or a mount; `in:` or `on:` a bag or a mount), then yours before a companion's, then what is not
// worn, then loose before packed. Stacks are never joined here, so a deleted reply leaves every other reply's loss as it was.

import { foldKey } from '../../../core/text.js';
import { labelOf } from '../../scene/domains/common.js';
import { cleanName } from '../../scene/names.js';
import { personNamed } from '../keepsake-people.js';
import { holderOf, contentsOf } from '../container-holder.js';
import { samePlace, namesPlace, atPlace } from '../reach.js';
import { condOf } from '../state.js';
import { boundId, takeAcross } from '../stacks.js';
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
        // ("Brock's mule" is not your "Mule")
        const whose = text => /['’]s(?![\p{L}])/u.test(text);
        return names.some(name => boxes.some(box => nearNames(name, box) && (!whose(name) || whose(box)))) ? 1 : 2;
    };
}

// `stacks` in the order a line takes them.
function inOrder(ctx, inv, stacks, line) {
    if (stacks.length < 2) return stacks;
    const named = naming(ctx, inv, line);
    const rank = new Map(stacks.map(stack => [stack, [
        named(stack), (stack.owner ?? 'party') === 'party' ? 0 : 1, stack.equipped === null ? 0 : 1, holderOf(inv, stack) === null && stack.on === undefined ? 0 : 1,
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

const bare = text => foldKey(text).replace(/^the\s+/, '');
const lastPart = place => String(place).split(' / ').at(-1);

/**
 * The lots a line takes or changes, in order. `within`: those in its reach as the older rules have it. First what is stored at the place its `from:` names
 * (its whole name, or the last part of it where the scene is) and the load it names on a mount standing where the scene is. With nothing in reach: the one
 * store the `from:` words fit, else, when the line names nowhere, the load of any such mount.
 */
export function lotsFor(ctx, inv, line, defId, within) {
    const free = storedStacks(ctx, inv, defId).filter(row => !boundId(ctx, row.stack));
    const from = said(line, 'from');
    const named = naming(ctx, inv, line);
    const halted = free.filter(row => row.stack.place === undefined && standsHere(ctx, row.place)).map(row => row.stack);
    const there = from ? free.filter(row => bare(row.place) === bare(from) || (bare(lastPart(row.place)) === bare(from) && atPlace(ctx, row.place, true))).map(row => row.stack) : [];
    const first = new Set([...there, ...inOrder(ctx, inv, halted.filter(stack => named(stack) < 2), line)]);
    if (first.size) return [...first, ...inOrder(ctx, inv, within.filter(stack => !first.has(stack)), line)];
    if (within.length) return inOrder(ctx, inv, within, line);
    const fits = place => samePlace(place, from) || bare(lastPart(place)) === bare(from);
    const inside = from ? free.filter(row => fits(row.place)) : [];
    if (inside.length) return new Set(inside.map(row => row.place)).size === 1 ? inside.map(row => row.stack) : [];
    // (a line that names somewhere else does not mean this one)
    return ['from', 'in', 'on'].some(label => said(line, label)) ? [] : inOrder(ctx, inv, halted, line);
}

/** Whether the `in:` or `on:` of a `~ item` line with a new note or count names, as written, where one of `lots` (those in reach) lies already: nothing moves then. */
export function liesThere(ctx, inv, lots, line) {
    const named = naming(ctx, inv, line, ['in', 'on']);
    // (a companion's bag is not one your things go in: only yours count)
    return lots.some(stack => (stack.owner ?? 'party') === 'party' && named(stack) === 0);
}

/**
 * Sets the count of an item in several lots to `qty`. `group`: the lots the line is for (lotsMeant); `named`: the line names where they lie, so the count is
 * theirs alone, and a higher one first takes from your loose ones; else it is all you have of it in `held`, worn ones too. Returns `{ more, left }`: how many are gained beyond
 * what there is (the caller adds them to the first), and how many lie elsewhere; null when it cannot say where a higher count comes from.
 */
export function countLots(inv, group, held, qty, named) {
    const [first] = group;
    const total = list => list.reduce((sum, stack) => sum + stack.qty, 0);
    const mine = held.filter(stack => !group.includes(stack) && (stack.owner ?? 'party') === (first.owner ?? 'party'));
    const alike = stack => (stack.key === true) === (first.key === true) && stack.bound === undefined && stack.mount !== true && contentsOf(inv, stack.id).length === 0;
    const others = mine.filter(alike);
    if (!named) {
        if (others.length < mine.length) return null;
        const all = [...group, ...others];
        const have = total(all);
        if (qty < have) takeAcross(inv, all, have - qty);
        return { more: Math.max(0, qty - have), left: 0 };
    }
    const have = total(group);
    if (qty <= have) {
        takeAcross(inv, group, have - qty);
        return { more: 0, left: total(others) };
    }
    const loose = others.filter(stack => stack.equipped === null && first.equipped === null && stack.place === undefined && stack.on === undefined && holderOf(inv, stack) === null && condOf(stack, inv) === condOf(first, inv));
    const moved = Math.min(qty - have, total(loose));
    if (have + moved < qty && held.some(stack => !group.includes(stack) && !loose.includes(stack))) return null;
    const left = total(others) - moved;
    if (moved > 0) takeAcross(inv, loose, moved);
    first.qty += moved;
    return { more: qty - have - moved, left };
}

/**
 * The stacks a `~ item` line's note or count is for, out of `held` (in order): the first, with those that lie with it and read as one. Pieces that do not
 * stack, and carriers, are each their own: only one the line names; null when it cannot say which.
 */
export function lotsMeant(ctx, inv, def, held, line) {
    const [first, ...others] = held;
    // (a `from:` that is none of these lots' names something else)
    const from = said(line, 'from');
    const at = first.place ?? standFinder(ctx, inv)(first)?.place ?? '';
    if (from && naming(ctx, inv, line, ['from'])(first) === 2 && !samePlace(at, from) && bare(lastPart(at)) !== bare(from)) return null;
    const key = stack => JSON.stringify([stack.owner ?? 'party', stack.equipped, holderOf(inv, stack), stack.on ?? null, stack.place ?? null, stack.key === true, stack.bound ?? null, condOf(stack, inv)]);
    const group = [first, ...others.filter(stack => key(stack) === key(first))];
    if (def.stack && !group.some(stack => stack.mount === true || contentsOf(inv, stack.id).length > 0)) return group;
    return group.length === 1 && naming(ctx, inv, line)(first) === 0 ? group : null;
}
