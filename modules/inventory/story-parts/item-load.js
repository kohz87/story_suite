// A story mount or cart holds things (static rule mark `cartLoad`, owner 6 Dec): `+ item X | on: Iron-hubbed handcart` and `~ item X | on: …` load onto a
// story mount (a row of `mounts.list`) when no carrier of that name is reachable. The mount must be with the party or at the place the scene is at.
// Its name is matched as written (foldKey) first, then by near names (near-names.js) when exactly one mount is near. The load is the stack's `on`
// (mount-load.js).

import { foldKey } from '../../../core/text.js';
import { cleanName } from '../../scene/names.js';
import { atPlace } from '../reach.js';
import { standsOf } from '../mount-load.js';
import { nearNames } from './near-names.js';

/** The mounts a story line can load: `[{ key, name, withParty }]` those with the party or stabled at the scene's place (the place the reply began at counts too). */
function loadable(ctx) {
    let scene = null;
    try { scene = ctx.read('scene'); } catch { scene = null; }
    const stands = standsOf({ domains: { scene } }, (name, args) => ctx.query(name, args), true);
    return [...stands].filter(([, stand]) => stand.withParty || atPlace(ctx, stand.place, true)).map(([key, stand]) => ({ key, name: stand.name, withParty: stand.withParty }));
}

/** `{ key, name, withParty }` for the story mount the name means (`near`: by near names, only when one is near), `{ many: [names] }` when several are near, or null. */
export function mountNamed(ctx, written, near = false) {
    const name = cleanName(written);
    const rows = loadable(ctx);
    const exact = rows.filter(row => foldKey(row.name) === foldKey(name));
    if (!near) return exact[0] ?? null;
    const close = rows.filter(row => nearNames(name, row.name));
    if (close.length === 1) return close[0];
    return close.length > 1 ? { many: close.map(row => row.name).slice(0, 4) } : null;
}

/** Loads the stacks `ids` onto the mount `key`: they leave any container they were in, and what is inside them goes along. */
export function loadOnMount(inv, ids, key) {
    for (const id of ids) {
        const stack = inv.stacks[id];
        if (!stack) continue;
        delete stack.in;
        stack.on = key;
    }
}
