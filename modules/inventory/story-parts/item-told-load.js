// The load a story item line names outright by its mount (static rule mark `mountWhole`, owner 23 Dec: "- item Rations | qty: 10 | on: Road-wagon" was refused
// because the wagon's `where` read as another place): what of the item lies on that very mount while it stands elsewhere. A line that also says where the item
// is put or taken from (`in:`, `from:`, `left at:`) is read so only under the mark `mountTown`, by the older rules before it. A mount with the party is not read here (reachable already).

import { foldKey } from '../../../core/text.js';
import { labelOf } from '../../scene/domains/common.js';
import { cleanName, resolveDef } from '../../scene/names.js';
import { mountMeant } from '../../scene/mounts-parts/known-name.js';
import { carrierOf } from '../carrier-of.js';
import { personNamed } from '../keepsake-people.js';
import { holderOf } from '../container-holder.js';
import { standFinder } from '../mount-away.js';
import { reaching } from '../mount-town.js';
import { notYours } from '../mount-yours.js';
import { samePlace } from '../reach.js';
import { boundId } from '../stacks.js';
import { marked } from './shared-marked.js';

const holderName = (inv, stack) => { const holder = holderOf(inv, stack); return holder === null ? null : foldKey(inv.defs[inv.stacks[holder].def]?.name); };

// Whether `from:` names somebody, or another place where some of it lies: that is where it is taken from then.
function fromOther(ctx, inv, line, defId) {
    const from = cleanName(labelOf(line, 'from') ?? '');
    const at = place => samePlace(place, from) || foldKey(place.split(' / ').at(-1)) === foldKey(from);
    return from !== '' && (personNamed(ctx, from) !== null || Object.values(inv.stacks).some(stack => stack.def === defId && typeof stack.place === 'string' && at(stack.place)));
}

/** The stacks of the def that lie on the mount the line's `on:` names as written (its name, or one it had), when that mount is not with the party; loose ones first. [] for any other line. */
export function toldLoad(ctx, inv, line, defId) {
    if (!marked(ctx, 'mountWhole')) return [];
    const name = cleanName(labelOf(line, 'on') ?? '');
    if (!name || (marked(ctx, 'mountTown') ? fromOther(ctx, inv, line, defId) : ['in', 'from', 'left at'].some(label => cleanName(labelOf(line, label) ?? '')))) return [];
    let scene = null;
    try { scene = ctx.read('scene'); } catch { return []; }
    const key = mountMeant(ctx, scene, name)?.key ?? null;
    if (key === null || notYours(ctx, scene.mounts[key])) return [];
    // (a carrier of that name in the Bag could be meant as well)
    const known = resolveDef(inv, name);
    const alike = stack => stack.def === known.id || foldKey(inv.defs[stack.def]?.name) === foldKey(name);
    if (Object.values(inv.stacks).some(stack => alike(stack) && carrierOf(inv, stack))) return [];
    const stand = standFinder(ctx, inv);
    const there = Object.values(inv.stacks).filter(stack => stack.def === defId && (stack.owner ?? 'party') === 'party').filter(stack => { const at = stand(stack); return at?.key === key && at.withParty === false; });
    // (what is in the bag its `in:` names first, then loose ones)
    const box = foldKey(cleanName(labelOf(line, 'in') ?? ''));
    const packed = stack => { const holder = holderName(inv, stack); return holder === null ? 1 : box && holder === box ? 0 : 2; };
    return there.filter(stack => !boundId(ctx, stack)).sort((a, b) => packed(a) - packed(b) || (a.id < b.id ? -1 : 1));
}

/**
 * (mountTown) Whether a `~ item` line takes the load `told` (toldLoad's) off its mount: with `left at:` (`down`), or an `in:` (`box`) that is no bag it lies in already.
 * → the ctx to read that with, the mount's own bags in reach, else null.
 */
export function offMount(ctx, inv, told, down, box) {
    if (!told.length || !marked(ctx, 'mountTown') || (down === null && (box === null || told.some(stack => holderName(inv, stack) === foldKey(box))))) return null;
    return reaching(ctx, [standFinder(ctx, inv)(told[0]).key]);
}
