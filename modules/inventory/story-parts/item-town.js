// A `- item` or `~ item` line that finds nothing in reach takes the load of the party's own mount standing in the scene's town, at whatever spot (static rule mark
// `mountTown`; mount-town.js says which mounts): the line is then read with those mounts in reach, as one with the party. What is in reach always comes first, and a
// line that names somewhere else does not mean that load. Under the mark `townLoad` a loss of more than is in reach takes the rest from them.

import { foldKey } from '../../../core/text.js';
import { labelOf } from '../../scene/domains/common.js';
import { cleanName, resolveDef } from '../../scene/names.js';
import { lineQty } from '../lines.js';
import { placeOfLine } from '../left-place.js';
import { personNamed } from '../keepsake-people.js';
import { standFinder } from '../mount-away.js';
import { onStabled } from '../mount-reach.js';
import { reaching, townMounts } from '../mount-town.js';
import { storedPlace } from '../place-resolve.js';
import { reachable, samePlace } from '../reach.js';
import { boundId, stacksOf } from '../stacks.js';
import { hereStacks } from './item-here.js';
import { lotsFor } from './item-lots.js';
import { nearItem } from './item-near.js';
import { carriedNow } from './item-stored.js';
import { toldLoad } from './item-told-load.js';
import { lotNaming } from './lot-naming.js';
import { marked } from './shared-marked.js';

const said = (line, label) => cleanName(labelOf(line, label) ?? '');
const total = stacks => stacks.reduce((sum, stack) => sum + stack.qty, 0);

// Whether the line finds the item without them: carried, at the scene's place, or on the mount its `on:` names.
function inReach(ctx, inv, line, defId, down) {
    if (toldLoad(ctx, inv, line, defId).length) return true;
    if (line.op === '-') return reachable(ctx, stacksOf(inv, defId)).length > 0 || (down === null && (hereStacks(ctx, inv, defId).length > 0 || lotsFor(ctx, inv, line, defId, []).length > 0));
    // (what lies here can take a note or a count; it is not carried, so it goes nowhere)
    const moves = down !== null || ['in', 'on'].some(label => said(line, label));
    return carriedNow(ctx, inv, defId).length > 0 || (!moves && hereStacks(ctx, inv, defId).length > 0);
}

// Whether the line's `from:` (and for a loss `in:` and `on:`) names another place than where `stack` lies: "on: Wren" is who it was used on.
function elsewhere(ctx, inv, line, stack, place) {
    const labels = line.op === '-' ? ['from', 'in', 'on'] : ['from'];
    const named = labels.filter(label => said(line, label));
    if (!named.length || lotNaming(ctx, inv, line, named)(stack) < 2) return false;
    let here = '';
    try { here = ctx.read('scene').place?.name ?? ''; } catch { here = ''; }
    return !named.every(label => (label === 'on' ? personNamed(ctx, said(line, 'on')) !== null : label === 'from' && [place, here].some(each => samePlace(each, said(line, 'from')))));
}

// (townLoad) What a `- item` line would take from without them when that is something but less than it wants, else null: carried, at the scene's place, or on the mount it names.
function tooFew(ctx, inv, line, defId, down) {
    if (line.op !== '-' || !marked(ctx, 'townLoad') || toldLoad(ctx, inv, line, defId).length) return null;
    const free = stacks => stacks.filter(stack => !boundId(ctx, stack));
    const carried = free(reachable(ctx, stacksOf(inv, defId)));
    const near = down === null ? lotsFor(ctx, inv, line, defId, carried.length ? carried : hereStacks(ctx, inv, defId)) : carried;
    return near.length && total(near) < lineQty(ctx, line, 1) ? near : null;
}

/** The ctx to read the line with when only the load of a mount in the scene's town can be meant, or is needed too (tooFew), else null. `name`: the item's as written. */
export function townReach(ctx, inv, line, name) {
    if (line.op === '+' || ctx.townReach || !marked(ctx, 'mountTown') || !Object.values(inv.stacks).some(stack => typeof stack.on === 'string')) return null;
    const known = resolveDef(inv, name);
    if (known.status !== 'found') return null;
    const written = placeOfLine(line);
    const down = written === null ? null : storedPlace(ctx, inv, written);
    const near = tooFew(ctx, inv, line, known.id, down);
    if (!near && inReach(ctx, inv, line, known.id, down)) return null;
    const stand = standFinder(ctx, inv);
    const away = Object.values(inv.stacks).filter(stack => stack.def === known.id && (stack.owner ?? 'party') === 'party' && !boundId(ctx, stack) && stand(stack)?.withParty === false);
    if (!away.length) return null;
    const keys = townMounts(ctx, inv, new Set(away.map(stack => stand(stack).key)));
    const load = away.filter(stack => keys.has(stand(stack).key) && !near?.includes(stack) && !elsewhere(ctx, inv, line, stack, stand(stack).place));
    if (!load.length || (near && total(near) + total(load) < lineQty(ctx, line, 1))) return null;
    if (down !== null) {
        // (told again: as many as the line says lie there already, and the mounts have fewer)
        const there = Object.values(inv.stacks).some(stack => stack.def === known.id && stack.place === down);
        const qty = Number(labelOf(line, 'qty', 'quantity', 'count') ?? 1);
        if (line.op === '-' && !near && there && total(load) < qty) return null;
        // (`~ … | left at:` the place its mount stands at: it stays on the mount)
        if (line.op === '~' && load.every(stack => foldKey(stand(stack).place) === foldKey(down))) return null;
    }
    return reaching(ctx, load.map(stack => stand(stack).key));
}

/** The lots of a loss read with those mounts in reach, in the order they are taken: theirs before what you carry when it is put `down` somewhere (that is the wagon unloaded), else after it. */
export function townFirst(ctx, inv, stacks, down) {
    if (!ctx.townReach) return stacks;
    const theirs = stacks.filter(stack => onStabled(ctx, inv, stack));
    const yours = stacks.filter(stack => !theirs.includes(stack));
    return down ? [...theirs, ...yours] : [...yours, ...theirs];
}

/** For a `- item` line whose name is no item's and near none in reach: the near item (item-near.js) on a mount in the scene's town, or null. */
export function townNear(ctx, inv, line, name) {
    if (line.op !== '-' || ctx.townReach || !marked(ctx, 'mountTown') || resolveDef(inv, name).status !== 'none' || !Object.values(inv.stacks).some(stack => typeof stack.on === 'string')) return null;
    const keys = townMounts(ctx, inv);
    return keys.size ? nearItem(reaching(ctx, keys), inv, line.op, name, line) : null;
}
