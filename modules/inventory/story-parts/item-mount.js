// An item line that names a mount or cart the story has already (rule mark oneMount, owner, 14 Dec): it is read as that mount's own line, so the Bag never
// holds it a second time. "+ item Brown mare | mount" adds nothing, "| left at: Low Ford" stables it, "| to: Sai" gives it to them, "- item Brown mare" loses it.

import { foldKey } from '../../../core/text.js';
import { CORE_FEATURE } from '../../../core/features.js';
import { labelOf } from '../../scene/domains/common.js';
import { cleanName, resolveDef } from '../../scene/names.js';
import { MAX_WHERE } from '../../scene/mounts-parts/caps-text.js';
import { WHERE_SHOWN } from '../../scene/mounts-parts/caps-told.js';
import { captureMount } from '../../scene/mounts-parts/capture.js';
import { namesMember } from '../../scene/mounts-parts/riders.js';
import { mountOnceNamed } from '../../scene/mounts-parts/known-name.js';
import { itemMount } from '../../scene/mounts-parts/one-mount.js';
import { partyNames } from '../gear/carry-parts/party-names.js';
import { featureOn } from '../state.js';
import { standsOf } from '../mount-load.js';
import { spotsFor } from '../known-spots.js';
import { stabledAt } from '../story-mounts.js';
import { lineQty } from '../lines.js';
import { marked } from './shared-marked.js';
import { bagSaid } from './item-bag-move.js';
import { mountMark } from './item-carrier.js';
import { cartByName } from './item-here.js';

/** The result of the line read as the mount's own, or null when it is an ordinary item line. */
export function asMountLine(ctx, inv, line, name) {
    if (!marked(ctx, 'oneMount') || !featureOn(ctx, CORE_FEATURE.mounts)) return null;
    const scene = ctx.read('scene');
    // (a gain that is no fetching is a new animal, though another had the name once)
    const once = marked(ctx, 'mountTold') && (line.op !== '+' || labelOf(line, 'from')) ? mountOnceNamed(scene, name) : null;
    const [key, row] = once ? [once, scene.mounts[once]] : Object.entries(scene?.mounts ?? {}).find(([, each]) => foldKey(each?.name) === foldKey(name)) ?? [];
    const said = mountMark(line).mount || cartByName(name);
    // (most lines: no mount is meant, so the Bag is not looked through)
    if (!row && !said) return null;
    // (the one the Bag holds as an item: the mount's own line takes it over; with no mount of the story's, naming it again is no second one)
    const held = itemMount(ctx, name);
    const qty = lineQty(ctx, line, 1);
    const label = word => cleanName(labelOf(line, word) ?? '');
    const gain = line.op === '+' && said && qty === 1 && !['in', 'on'].some(label);
    if (!row) return held && !held.place && gain && !['left at', 'to', 'from'].some(label) ? { summary: `${name} is already with you.`, data: { stack: held.stack }, narrate: false } : null;
    // (a thing of that name in the Bag or left somewhere, "Nettle" the herb and the pony, is what an item line means; one it had, when the name is no mount's, too)
    const known = resolveDef(inv, name);
    if (known.status === 'ambiguous' || Object.values(inv.stacks).some(stack => stack.def === known.id && stack.id !== held?.stack)) return null;
    if (known.status === 'found' && !held && !said) return null;
    const move = (op, labels = {}) => captureMount(ctx, { op, name: row.name, text: '', labels });
    const query = (ask, args) => ctx.query(ask, args);
    const ours = to => Boolean(to) && namesMember(to, partyNames(query, { persona: false }));
    const left = label('left at');
    const leftAt = left ? stabledAt(left, marked(ctx, 'mountWhole') ? MAX_WHERE : WHERE_SHOWN) : '';
    const to = label('to');
    if (line.op === '-') {
        // (part of a string left or given: which of them cannot be said on one entry)
        if (qty > row.count || (qty < row.count && (left || ours(to)))) return null;
        if (left) return move('~', { where: leftAt });
        if (ours(to)) return move('~', { where: `led by ${to}` });
        // (bagMoves: a cart put into a bag you carry, or taken out of it, is yours still)
        const into = bagSaid(ctx, inv, line, 'to');
        if (into) return move('~', { where: `with the party (inside ${into.name})` });
        if (bagSaid(ctx, inv, line, 'from')) return move('~', { where: 'with the party' });
        // (one of a string: the others stay)
        return qty < row.count ? move('~', { count: String(row.count - qty) }) : move('-');
    }
    if (!gain && !(line.op === '+' && qty === 1 && label('from')) && !(line.op === '~' && mountMark(line).mount)) return null;
    if (left) return move('~', { where: leftAt });
    if (ours(to)) return move('~', { where: `led by ${to}` });
    if (line.op === '+' && standsOf({ domains: { scene } }, query, true, spotsFor(ctx, inv)).get(key)?.withParty === false) return move('~', { where: 'with the party' });
    if (held) move('~');
    return { summary: `${row.name} is already with you.`, data: { mount: key }, narrate: false };
}
