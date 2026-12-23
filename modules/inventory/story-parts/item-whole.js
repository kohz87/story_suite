// An item line that moves a stack and says no number means all of it (rule mark `itemWhole`, owner 23 Dec: "it's not moving items to base properly"; "- item Road
// provisions | left at: the yard" put 1 of 70 down): `- item … | left at:` all you have of it (what its `in:`, `on:` or `from:` names, when it names some), never what is
// worn or a companion's; `+ item … | from:` a place all that lies there; `- item … | to:` someone all of a thing whose name is of several ("Bandage-rolls"), one of any
// other, and of weapons, armour and bags. A thing that does not stack, and a line with a number anywhere in its words, is read as ever.

import { labelOf } from '../../scene/domains/common.js';
import { resolveDef } from '../../scene/names.js';
import { carrierOf } from '../carrier-of.js';
import { personNamed } from '../keepsake-people.js';
import { leftStacks } from '../left-move.js';
import { headNoun } from '../mount-name.js';
import { reachable } from '../reach.js';
import { boundId, stacksOf } from '../stacks.js';
import { isGear } from './gift-kind.js';
import { giftWhole } from './item-gift.js';
import { linePlace } from './item-place.js';
import { toldLoad } from './item-told-load.js';
import { lotNaming } from './lot-naming.js';
import { marked } from './shared-marked.js';

const total = stacks => stacks.reduce((sum, stack) => sum + stack.qty, 0);
const several = name => /[^s]s$/.test(headNoun(name));

// The stacks the line moves whole, or none.
function wholeLots(ctx, inv, line, def) {
    if (line.op === '+') {
        const from = labelOf(line, 'from');
        const place = from === null || personNamed(ctx, from) ? null : linePlace(ctx, inv, line);
        return place === null ? [] : leftStacks(inv, place, def.id);
    }
    const mine = () => reachable(ctx, stacksOf(inv, def.id)).filter(stack => (stack.owner ?? 'party') === 'party' && stack.equipped === null && !boundId(ctx, stack));
    const to = labelOf(line, 'to');
    if (to !== null) {
        const person = personNamed(ctx, to);
        if (!person || !several(def.name) || isGear(def) || !giftWhole(ctx, inv, def, person)) return [];
        const lots = mine();
        return lots.some(stack => carrierOf(inv, stack)) ? [] : lots;
    }
    if (labelOf(line, 'left at') === null) return [];
    const loaded = toldLoad(ctx, inv, line, def.id);
    if (loaded.length) return loaded;
    const lots = mine();
    const how = lotNaming(ctx, inv, line);
    const named = lots.filter(stack => how(stack) < 2);
    return named.length ? named : lots;
}

/** The line with the count it means (`qty`) and the IDs of the stacks it moves (`whole`) when it moves a stack with no number said; else the line as it is. `name`: the item's as written. */
export function wholeLine(ctx, inv, line, name) {
    if (!marked(ctx, 'itemWhole') || !['+', '-'].includes(line.op) || labelOf(line, 'qty', 'quantity', 'count') !== null || /\d/.test(String(line.text ?? ''))) return line;
    const known = resolveDef(inv, name);
    const def = known.status === 'found' ? inv.defs[known.id] : null;
    if (!def || def.stack === false) return line;
    const lots = wholeLots(ctx, inv, line, def);
    return total(lots) > 1 ? { ...line, labels: { ...line.labels, qty: String(total(lots)) }, whole: lots.map(stack => stack.id) } : line;
}
