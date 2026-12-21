// The reader's "My base" marks in a Bag Edit: a place marked or unmarked as the reader's base (`inventory.bases`, at most BASES_MAX place names,
// each once however it is written). Nothing is stored until a base is marked, and the list goes when its last base is unmarked. Refusals are ctx.fail.

import { BASES_MAX } from './state-parts/limits-check.js';

const same = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

/** Marks (`on` true) or unmarks the place as a base; a place marked again, or unmarked when it is not a base, changes nothing. */
export function setBase(ctx, inv, place, on) {
    const name = String(place).trim();
    const had = Array.isArray(inv.bases) ? inv.bases : [];
    const kept = had.filter(base => !same(base, name));
    if (on && kept.length !== had.length) return;
    if (on) {
        if (had.length >= BASES_MAX) ctx.fail('REFUSED', `At most ${BASES_MAX} places can be your base.`);
        inv.bases = [...had, name];
    } else if (kept.length) inv.bases = kept;
    else delete inv.bases;
}
