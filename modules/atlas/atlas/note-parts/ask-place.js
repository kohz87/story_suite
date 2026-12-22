// Asks the narrator where a new place lies: a reminder each turn, and a question while the map has only a guess for the scene's place. Pure.

import { isIndoors } from '../map-parts/outside.js';

/** The room of both in tokens (characters / 4), beside the places line's own. */
export const ASK_TAIL_BUDGET = 100;

/** Ends the "Where places lie" line, each turn: what a place new to the map needs on its line. */
export const NEW_PLACE_AT = 'Going to a place new to the map: its ~ place line must say at: how far and which way from a known one.';

const NAMED = 3;   // known places the question names, the nearest to the guess first

/**
 * Asks where the scene's place lies when nothing said it, so the map has only a guess beside the last place ('' when it is known, a pack's, a building,
 * or inside a town: a landmark line gives a point of its own, not one in the town). `pointOf(place)`: its vouched-for point or null. It names places
 * the map does know, as an answer told from another guess would place nothing.
 */
export function askWhere(world, here, pointOf) {
    const at = world.find(here);
    if (!at || !at.atlasId || at.parent || at.name.includes(' / ') || isIndoors(at.kind) || pointOf(at)) return '';
    const far = point => (Number.isFinite(at.x) && Number.isFinite(at.y) ? Math.hypot(point.x - at.x, point.y - at.y) : 0);
    const known = world.places
        .filter(place => !place.hidden && !place.parent && !place.name.includes(' / ') && (place.layer || '') === (at.layer || ''))
        .map(place => ({ name: place.name, point: pointOf(place) }))
        .filter(entry => entry.point)
        .sort((a, b) => far(a.point) - far(b.point) || (a.name < b.name ? -1 : 1))
        .slice(0, NAMED)
        .map(entry => entry.name);
    if (!known.length) return '';
    return `The map does not know where ${at.name} lies. Write + landmark ${at.name} once, with at: and its distance and way as the story went, from a place the map knows (${known.join(', ')}). The form: at: 5 km east of ${known[0]}.`;
}
