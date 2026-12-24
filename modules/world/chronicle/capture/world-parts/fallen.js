// A world line that plainly tells a town of the map fell sets the pack's `fallen` condition there, and one that tells it was rebuilt lifts it (rule mark `placeFell`, owner 24 Dec:
// Bluewatch fell in the story with no `conditions:` on the line, so the pack's own fall could still come). Only where the packs declare `fallen` as a place's status.

import { readWorld } from '../../world-daily/read-world.js';
import { applyConditions } from './conditions.js';
import { townsTold } from './fallen-words.js';

const NAME = 'fallen';

/**
 * What the `line` of a story reply tells: `{ done, rest }`, `done` as applyConditions gives it (what does not hold is left out without a word), `rest` the line's own label `items` less
 * the `fallen` it told. A protected person's home counts as well: it has happened, and the condition moves nobody.
 */
export function applyFallen(ctx, line, items, why) {
    const nothing = { done: [], rest: items };
    if (ctx.cause !== 'story' || !ctx.carrier?.rules?.includes('placeFell')) return nothing;
    const world = readWorld((type, args) => ctx.query(type, args));
    if (!world.conditions.some(row => row?.name === NAME && row.scope === 'place' && row.placeStatus === true)) return nothing;
    const { fell, built } = townsTold([line?.name, line?.text], world.places);
    const stands = place => Object.values(ctx.draft('chronicle').conditions ?? {}).some(entry => entry?.name === NAME && entry.ref === place);
    const told = [...fell.filter(place => !stands(place)).map(ref => ({ name: NAME, clear: false, ref, told: true })), ...built.filter(stands).map(ref => ({ name: NAME, clear: true, ref }))];
    if (!told.length) return nothing;
    return { done: applyConditions(ctx, told, { place: '', region: '', why }).done, rest: items.filter(item => item.name.toLowerCase() !== NAME) };
}
