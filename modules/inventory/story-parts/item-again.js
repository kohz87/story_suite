// An unloading the reply (or the next one) tells a second time (static rule mark `townLoad`): the wagon is empty of it and the things lie where the line puts them, so
// it changes nothing and is no fault. Only when that is sure; any other line is read as ever.

import { labelOf } from '../../scene/domains/common.js';
import { cleanName, trimText } from '../../scene/names.js';
import { lineQty } from '../lines.js';
import { standFinder } from '../mount-away.js';
import { MAX_NOTE } from '../state.js';
import { linePlace } from './item-place.js';
import { mountSaid } from './item-told-load.js';
import { marked } from './shared-marked.js';

const there = (inv, defId, place) => Object.values(inv?.stacks ?? {}).filter(stack => stack.def === defId && stack.place === place);
const total = stacks => stacks.reduce((sum, stack) => sum + stack.qty, 0);
const already = (def, place) => ({ summary: `${def.name} is already at ${place}.`, data: { def: def.id, place }, narrate: false });

// Whether the line names a mount of the party's that has none of the item (any more).
function emptied(ctx, inv, line, defId) {
    const mount = mountSaid(ctx, inv, line, 'on') ?? mountSaid(ctx, inv, line, 'from');
    const stand = mount ? standFinder(ctx, inv) : null;
    return mount !== null && !Object.values(inv.stacks).some(stack => stack.def === defId && stand(stack)?.key === mount.key);
}

/** The result of a `- item … | left at:` line when this very reply has put just as many down there already and there are not enough left, or none on the mount it names; else null. */
export function putDownAgain(ctx, inv, line, def, { place, qty, have, onMount }) {
    if (!marked(ctx, 'townLoad') || onMount || !(have < qty || emptied(ctx, inv, line, def.id))) return null;
    let start = null;
    try { start = ctx.carrier?.atStart?.('inventory') ?? null; } catch { start = null; }
    return start && total(there(inv, def.id, place)) - total(there(start, def.id, place)) === qty ? already(def, place) : null;
}

/** The result of a `~ item … | on: <mount> | left at: <place>` line when none is on that mount and it lies at the place with the count and note the line says; else null. */
export function unloadedAlready(ctx, inv, line, def) {
    if (!marked(ctx, 'townLoad') || ['in', 'wear', 'repair', 'repaired', 'mend', 'name', 'rename', 'equipped', 'equip', 'worn'].some(label => labelOf(line, label) !== null)) return null;
    const place = linePlace(ctx, inv, line);
    const lots = place === null ? [] : there(inv, def.id, place);
    if (!lots.length || !emptied(ctx, inv, line, def.id)) return null;
    const count = labelOf(line, 'qty', 'quantity', 'count') === null ? null : lineQty(ctx, line, null);
    const note = labelOf(line, 'note');
    const same = (count === null || count === total(lots)) && (note === null || lots.every(stack => stack.note === trimText(note, MAX_NOTE)));
    return same ? already(def, place) : null;
}
