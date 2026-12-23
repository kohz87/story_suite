// The load a story item line names outright by its mount (static rule mark `mountWhole`, owner 23 Dec: "- item Rations | qty: 10 | on: Road-wagon" was refused
// because the wagon's `where` read as another place): what of the item lies on that very mount while it stands elsewhere. A line that also says where the item
// is put or taken from (`in:`, `from:`, `left at:`) is read by the older rules, as is one naming a mount with the party (reachable already).

import { foldKey } from '../../../core/text.js';
import { labelOf } from '../../scene/domains/common.js';
import { cleanName, resolveDef } from '../../scene/names.js';
import { mountMeant } from '../../scene/mounts-parts/known-name.js';
import { namesMember } from '../../scene/mounts-parts/riders.js';
import { partyNames } from '../gear/carry-parts/party-names.js';
import { carrierOf } from '../carrier-of.js';
import { personNamed } from '../keepsake-people.js';
import { holderOf } from '../container-holder.js';
import { standFinder } from '../mount-away.js';
import { boundId } from '../stacks.js';
import { marked } from './shared-marked.js';

const GIVEN = /(?<![\p{L}])(?:sold|traded|gifted|given|lent)\s+to(?![\p{L}])/iu;
const WHOSE = /^(.+?)['’]s?\s/u;

// Somebody else's animal: "Brock's mule" when Brock is someone of the story outside the party, or one its `where` says was sold or lent.
function notYours(ctx, row) {
    if (GIVEN.test(String(row.where ?? ''))) return true;
    const whose = WHOSE.exec(String(row.name))?.[1];
    if (whose === undefined || namesMember(whose, partyNames((name, args) => ctx.query(name, args), { persona: false }))) return false;
    const present = (ctx.read('scene').present ?? []).map(person => (typeof person === 'string' ? person : person?.name)).filter(Boolean);
    return personNamed(ctx, whose) !== null || namesMember(whose, present);
}

/** The stacks of the def that lie on the mount the line's `on:` names as written (its name, or one it had), when that mount is not with the party; loose ones first. [] for any other line. */
export function toldLoad(ctx, inv, line, defId) {
    if (!marked(ctx, 'mountWhole')) return [];
    const name = cleanName(labelOf(line, 'on') ?? '');
    if (!name || ['in', 'from', 'left at'].some(label => cleanName(labelOf(line, label) ?? ''))) return [];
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
    const packed = stack => (holderOf(inv, stack) === null ? 0 : 1);
    return there.filter(stack => !boundId(ctx, stack)).sort((a, b) => packed(a) - packed(b) || (a.id < b.id ? -1 : 1));
}
