// What `items.carry` answers from Story Block's own rules (H22, Bag v4): the reader's own load against their limit, their base plus the
// carriers they have (../load-people.js), or whether more fits it. Mounts and carts belong to a person now; nothing is pooled. A carry
// module that answers `items.carry` takes this answer's place.

import { isPlainObject } from '../../scene/domains/common.js';
import { weightFor } from '../gear.js';
import { personLoad } from '../load-people.js';

// The scene's mount rows, as the (feature-gated) `mounts.list` query gives them, for the Party paper-doll's Mount slot: none while Mounts is off.
export const mountRowsOf = tools => { try { const rows = tools?.query?.('mounts.list'); return Array.isArray(rows) ? rows : []; } catch { return []; } };

/**
 * The reader's load picture: `{ on: true, load, fixed, base, carriers, capacity, encumbered }`. `fixed` (= `base`) is the reader's base
 * limit (the chat's own number, else the `loadLimit` setting `env.settings()` gives); `carriers` what each of their carriers adds.
 */
export function readerLoad(state, tools, env) {
    let settings = {};
    try { settings = env?.settings?.() ?? {}; } catch { settings = {}; }
    const picture = personLoad(state?.domains?.inventory, 'party', { fixed: settings.loadLimit });
    return { on: true, load: picture.load, fixed: picture.base, base: picture.base, carriers: picture.carriers, capacity: picture.limit, encumbered: picture.encumbered };
}

/** Whether `weight` more fits the reader's picture: { ok: true } or { ok: false, message } (the Bag's refusal). Nothing weighs 0 and always fits. */
export function fitsLoad(picture, weight) {
    if (!(weight > 0)) return { ok: true };
    if (picture.load + weight <= picture.capacity) return { ok: true };
    return { ok: false, message: `You cannot carry that: ${picture.load} of ${picture.capacity} carried.` };
}

// What `add` ([{ defId, qty }]) weighs: each def's weight × count; a def not held yet weighs 1 a unit.
const weightOf = (add, defs) => (Array.isArray(add) ? add : []).reduce((sum, entry) => {
    const qty = Number.isSafeInteger(entry?.qty) && entry.qty > 0 ? entry.qty : 0;
    return sum + (isPlainObject(defs?.[entry?.defId]) ? weightFor(defs[entry.defId]) * qty : qty);
}, 0);

/** `items.carry { owner?, add? }`: the picture, or with `add` whether it fits ({ ok } | { ok: false, message }); only the reader's own takes are held to it. */
export function loadAnswer(state, args, tools, env) {
    const picture = readerLoad(state, tools, env);
    if (!Array.isArray(args?.add)) return picture;
    if (typeof args.owner === 'string' && args.owner !== 'party') return { ok: true };
    return fitsLoad(picture, weightOf(args.add, state?.domains?.inventory?.defs));
}
