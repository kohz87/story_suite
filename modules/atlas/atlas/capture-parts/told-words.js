// Reads what the story or the reader says of where a place lies ("12 km north of Place", "300 m east of Lockhead", a route's `way:`) and
// turns a way and a distance into a step on the map. Pure.

import { toldDistance } from './told-distance.js';

// The eight ways and the eight between them ("south-southwest") as (east, north) steps; their words, hyphen and space forms and letters.
const HALF = Math.tan(Math.PI / 8);
const STEPS = {
    n: [0, 1], ne: [1, 1], e: [1, 0], se: [1, -1], s: [0, -1], sw: [-1, -1], w: [-1, 0], nw: [-1, 1],
    nne: [HALF, 1], ene: [1, HALF], ese: [1, -HALF], sse: [HALF, -1], ssw: [-HALF, -1], wsw: [-1, -HALF], wnw: [-1, HALF], nnw: [-HALF, 1],
};
const NAMES = { north: 'n', south: 's', east: 'e', west: 'w' };

/** The most km the story can tell a new place away (more is a slip: the place stays unplaced, as with a way the code cannot read). */
export const MAX_TOLD_KM = 5000;

/** The compass key ('ne') a `way:` value names ("north-east", "northeast", "north east", "NE", "to the north"), or null. */
export function wayOf(text) {
    const words = String(text ?? '').toLowerCase().replace(/^\s*(?:to\s+the\s+|the\s+)/, '').replace(/[-\s]+/g, ' ').trim();
    if (STEPS[words.replace(/ /g, '')]) return words.replace(/ /g, '');
    const parts = words.replace(/\b(north|south)(east|west)$/, '$1 $2').split(' ');
    if (parts.length > 3 || !parts.every(part => NAMES[part])) return null;
    const key = parts.map(part => NAMES[part]).join('');
    return STEPS[key] ? key : null;
}

/** `at: 12 km north-east of Bluewatch Village` → `{ km: 12, way: 'ne', of: 'Bluewatch Village' }` (metres and "about" too, told-distance.js), or null. */
export function toldAt(text) {
    const far = toldDistance(text);
    const match = far?.rest.match(/^(.+?)\s+of\s+(.+)$/i);
    const way = match ? wayOf(match[1]) : null;
    return way && far.km > 0 && far.km <= MAX_TOLD_KM ? { km: far.km, way, of: match[2].trim() } : null;
}

/** The step `{ dx, dy }` on the map for `units` the `way` (a compass key), as the reader's map settings point north and east; null for no way. */
export function stepOf(way, units, map) {
    if (!Object.hasOwn(STEPS, way)) return null;
    const [east, north] = STEPS[way];
    const length = Math.hypot(east, north);
    return { dx: (east / length) * units * (map.east === 'left' ? -1 : 1), dy: (north / length) * units * (map.north === 'down' ? -1 : 1) };
}
