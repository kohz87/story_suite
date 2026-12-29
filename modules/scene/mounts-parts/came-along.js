// A mount the place line names among who came along ("~ place Mill Road | with: Rav, Asta"; rule mark `mountAlong`; owner, 29 Dec: a horse left outside a town
// stayed there through ninety days on the road, with its load) travels with the party again.

import { escapeKey } from '../../../core/ops.js';
import { spotsFor } from '../../inventory/known-spots.js';
import { standing } from '../../inventory/mount-stand.js';
import { partyNames } from '../../inventory/gear/carry-parts/party-names.js';
import { labelOf } from '../domains/common.js';
import { nameKey } from './shared-keys.js';

// Whether a mount line of this same reply says where the mount is: that line decides.
const toldHere = (ctx, name) => (ctx.carrier.lines?.() ?? []).some(line => line?.kind === 'mount' && nameKey(line.name ?? '') === nameKey(name) && labelOf(line, 'where', 'at', 'with'));

/** Writes "with the party" on each mount of the scene draft that `names` has and that stood elsewhere; the names of those it did. */
export function mountsAlong(ctx, scene, names) {
    if (ctx.carrier?.rules?.includes('mountAlong') !== true || !names.length) return [];
    const keys = new Set(names.map(nameKey));
    const rows = Object.entries(scene.mounts ?? {}).filter(([, row]) => keys.has(nameKey(row.name)) && !toldHere(ctx, row.name));
    if (!rows.length) return [];
    const crew = partyNames((name, args) => ctx.query(name, args), { persona: false });
    const spots = spotsFor(ctx);
    const away = rows.filter(([, row]) => !standing(row.where, { here: scene.place?.name ?? '', crew, spots, placed: row.placed === true }).withParty);
    for (const [key, row] of away) {
        ctx.ifThere('scene', `/mounts/${escapeKey(key)}`);
        row.where = 'with the party';
        delete row.placed;
        delete row.wroteAt;
    }
    return away.map(([, row]) => row.name);
}
