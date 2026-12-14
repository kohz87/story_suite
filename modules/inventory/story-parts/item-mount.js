// An item line that names a mount or cart the story has already (rule mark oneMount, owner, 14 Dec): it is read as that mount's own line, so the Bag never
// holds it a second time. "+ item Brown mare | mount" adds nothing, "| left at: Low Ford" stables it, "| to: Sai" gives it to them, "- item Brown mare" loses it.

import { foldKey } from '../../../core/text.js';
import { CORE_FEATURE } from '../../../core/features.js';
import { labelOf } from '../../scene/domains/common.js';
import { cleanName, resolveDef } from '../../scene/names.js';
import { captureMount } from '../../scene/mounts-parts/capture.js';
import { namesMember } from '../../scene/mounts-parts/riders.js';
import { itemMount } from '../../scene/mounts-parts/one-mount.js';
import { partyNames } from '../gear/carry-parts/party-names.js';
import { featureOn } from '../state.js';
import { stacksOf } from '../stacks.js';
import { standsOf } from '../mount-load.js';
import { stabledAt } from '../story-mounts.js';
import { lineQty } from '../lines.js';
import { marked } from './shared-marked.js';
import { mountMark } from './item-carrier.js';
import { cartByName } from './item-here.js';

/** The result of the line read as the mount's own, or null when it is an ordinary item line. */
export function asMountLine(ctx, inv, line, name) {
    if (!marked(ctx, 'oneMount') || !featureOn(ctx, CORE_FEATURE.mounts)) return null;
    const scene = ctx.read('scene');
    const [key, row] = Object.entries(scene?.mounts ?? {}).find(([, each]) => foldKey(each?.name) === foldKey(name)) ?? [];
    // (the one the Bag holds as an item: the mount's own line takes it over; with no mount of the story's, naming it again is no second one)
    const held = itemMount(ctx, name);
    const gain = line.op === '+' && (mountMark(line).mount || cartByName(name)) && labelOf(line, 'left at', 'to', 'in', 'on') === null && lineQty(ctx, line, 1) === 1;
    if (!row) return held && gain && labelOf(line, 'from') === null ? { summary: `${name} is already with you.`, data: { stack: held.stack }, narrate: false } : null;
    const known = resolveDef(inv, name);
    // (a thing of that name in the Bag too, "Nettle" the herb and the pony, is what an item line means)
    if (!held && known.status === 'found' && stacksOf(inv, known.id).length) return null;
    const said = mountMark(line).mount;
    const move = (op, where = null) => captureMount(ctx, { op, name: row.name, text: '', labels: where === null ? {} : { where } });
    const left = cleanName(labelOf(line, 'left at') ?? '');
    const query = (ask, args) => ctx.query(ask, args);
    if (line.op === '-') {
        const to = cleanName(labelOf(line, 'to') ?? '');
        if (left) return move('~', stabledAt(left));
        return to && namesMember(to, partyNames(query, { persona: false })) ? move('~', `led by ${to}`) : move('-');
    }
    const fetched = line.op === '+' && labelOf(line, 'from') !== null;
    if (!said && !fetched && !(line.op === '+' && cartByName(name))) return null;
    if (left) return move('~', stabledAt(left));
    if (line.op === '+' && standsOf({ domains: { scene } }, query).get(key)?.withParty === false) return move('~', 'with the party');
    if (held) move('~');
    return { summary: `${row.name} is already with you.`, data: { mount: key }, narrate: false };
}
