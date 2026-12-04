// The job: checking a format 4 world cast entry's `gear`: up to 6 of this pack's own items (slug or name), each equipment with a gear slot,
// one to a slot (two accessories). Kept as the items' ids. A bad list refuses that person alone, as every other bad cast field does.

import { CAST_LIMITS } from '../../limits.js';
import { slotWordOf } from '../../../modules/inventory/gear.js';
import { itemRefs } from '../items.js';

const baseOf = slot => slot.replace(/-[12]$/, '');

/** → the kept item ids (`items`: the pack's normalized items), or undefined after `say('gear', …)`. */
export function checkCastGear(value, items, packId, say) {
    const refuse = message => { say('gear', message); return undefined; };
    if (!Array.isArray(value) || !value.length || value.length > CAST_LIMITS.gear) return refuse(`gear must be a list of 1 to ${CAST_LIMITS.gear} of this pack's items.`);
    const refOf = itemRefs(items, packId);
    const byId = new Map(items.map(item => [item.id, item]));
    const kept = [];
    const worn = new Map();
    for (const entry of value) {
        const item = byId.get(refOf(entry));
        if (!item) return refuse(`gear names ${JSON.stringify(entry)}, which is no item of this pack.`);
        const slot = item.kind === 'equipment' ? slotWordOf(item.slot) : null;
        if (!slot) return refuse(`gear item "${item.name}" must be equipment with a gear slot (weapon, body, off-hand, head, cloak, feet, accessory).`);
        if (kept.includes(item.id)) return refuse(`gear names "${item.name}" twice.`);
        const place = baseOf(slot);
        worn.set(place, (worn.get(place) ?? 0) + 1);
        if (worn.get(place) > (place === 'accessory' ? 2 : 1)) return refuse(`gear has too many pieces for the ${place} slot ("${item.name}").`);
        kept.push(item.id);
    }
    return kept;
}
