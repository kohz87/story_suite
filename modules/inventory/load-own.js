// The reader's own load and capacity (B3, bag-engine item 6): what the reader's things weigh against the fixed load plus the mounts and carts that
// travel with them. Companions' things and anything left at a place are not in it. Encumbered is the load at or over the capacity, as the Carry
// card says (gear/carry.js atLimit). Pure.

import { isPlainObject } from '../scene/domains/common.js';
import { atLimit } from './gear/carry.js';
import { weightFor } from './gear/stats.js';
import { loadLimitOf } from './load-limit.js';
import { animalsOf, animalsCarry } from './load-animals.js';

const isLeft = stack => typeof stack?.place === 'string' && stack.place !== '';

/**
 * The reader's load picture from the state's inventory domain: { on: true, load, fixed, animals, capacity, encumbered }. The load is each of the
 * reader's stacks (owner 'party') not left at a place, its def's weight × count (coins free), worn or held alike. `fixed` is the load setting
 * (load-limit.js); `rows` the `mounts.list` rows; `place` and `crew` as load-animals.js reads them.
 */
export function ownLoadOf(inventory, { fixed, rows = [], place = '', crew = [] } = {}) {
    const defs = isPlainObject(inventory?.defs) ? inventory.defs : {};
    const stacks = Object.values(isPlainObject(inventory?.stacks) ? inventory.stacks : {});
    let load = 0;
    for (const stack of stacks) {
        if (!isPlainObject(stack) || stack.owner !== 'party' || isLeft(stack) || !isPlainObject(defs[stack.def])) continue;
        load += weightFor(defs[stack.def]) * (Number.isSafeInteger(stack.qty) ? stack.qty : 0);
    }
    const limit = loadLimitOf(fixed);
    const animals = animalsOf(rows, { place, crew });
    const capacity = limit + animalsCarry(animals);
    return { on: true, load, fixed: limit, animals, capacity, encumbered: atLimit(load, capacity) };
}

/**
 * Whether `weight` more fits the reader's picture: { ok: true } or { ok: false, message } (the Bag's refusal). Nothing weighs 0 and always fits.
 */
export function fitsLoad(picture, weight) {
    if (!(weight > 0)) return { ok: true };
    if (picture.load + weight <= picture.capacity) return { ok: true };
    return { ok: false, message: `You cannot carry that: ${picture.load} of ${picture.capacity} carried.` };
}
