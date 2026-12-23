// A story mount or cart holds things (static rule mark `cartLoad`, owner 6 Dec): `+ item X | on: Iron-hubbed handcart` and `~ item X | on: …` load onto a
// story mount (a row of `mounts.list`) when no carrier of that name is reachable. The mount must be with the party or at the place the scene is at.
// Its name is matched as written (foldKey) first, then by a near name (item-box-near.js: every word written is in the mount's name, whose last word is one of them) when exactly one mount is near. The load is the stack's `on`
// (mount-load.js).

import { foldKey } from '../../../core/text.js';
import { cleanName } from '../../scene/names.js';
import { atPlace } from '../reach.js';
import { contentsOf } from '../container-holder.js';
import { standsOf } from '../mount-load.js';
import { spotsFor } from '../known-spots.js';
import { mountMeant } from '../../scene/mounts-parts/known-name.js';
import { marked } from './shared-marked.js';
import { boxNear } from './item-box-near.js';

/** The mounts a story line can load: `[{ key, name, withParty }]` those with the party or stabled at the scene's place (the place the reply began at counts too). */
function loadable(ctx) {
    let scene = null;
    try { scene = ctx.read('scene'); } catch { scene = null; }
    const stands = standsOf({ domains: { scene } }, (name, args) => ctx.query(name, args), true, spotsFor(ctx));
    return [...stands].filter(([, stand]) => stand.withParty || atPlace(ctx, stand.reach ?? stand.place, true)).map(([key, stand]) => ({ key, name: stand.name, withParty: stand.withParty }));
}

/** `{ key, name, withParty }` for the story mount the name means (`near`: by near names, only when one is near), `{ many: [names] }` when several are near, or null. */
export function mountNamed(ctx, written, near = false) {
    const name = cleanName(written);
    const rows = loadable(ctx);
    const exact = rows.filter(row => foldKey(row.name) === foldKey(name));
    // (mountTold: the name it had before is that mount too, and so is "Its name (Sleet)")
    const once = !exact.length && marked(ctx, 'mountTold') ? mountMeant(ctx, ctx.read('scene'), name)?.key ?? null : null;
    if (once) return rows.find(row => row.key === once) ?? null;
    if (!near) return exact[0] ?? null;
    const close = rows.filter(row => boxNear(name, row.name));
    if (close.length === 1) return close[0];
    return close.length > 1 ? { many: close.map(row => row.name).slice(0, 4) } : null;
}

/** Loads the stacks `ids` onto the mount `key`: they leave any container they were in, and what is inside them goes along. */
export function loadOnMount(inv, ids, key) {
    for (const id of ids) {
        const stack = inv.stacks[id];
        if (!stack) continue;
        delete stack.in;
        // (a companion's bag loaded on a mount is the party's, with what is in it, as a carrier loaded on one is: it is written once, under the mount)
        for (const held of [stack, ...contentsOf(inv, id)]) held.owner = 'party';
        stack.on = key;
    }
}
