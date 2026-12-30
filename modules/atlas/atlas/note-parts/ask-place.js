// Asks the narrator where a new place lies: a reminder each turn, and a question while the map has only a guess for the scene's place; answered with a line, or in the story while the tracking model writes the lines. Pure.

import { isIndoors } from '../map-parts/outside.js';

/** The room of both in tokens (characters / 4), beside the places line's own. */
export const ASK_TAIL_BUDGET = 100;

/** Ends the "Where places lie" line, each turn: what a place new to the map needs on its line. */
export const NEW_PLACE_AT = 'Going to a place new to the map: its ~ place line must say at: how far and which way from a known one.';

/** The same while the tracking model writes that down from the story. */
export const NEW_PLACE_SAID = 'Going to a place new to the map: say in the story how far and which way it lies from a known one.';

const NAMED = 3;   // known places the question names, the nearest to the guess first

// What is asked while the tracking model writes the line down: `from`, places the map knows.
const inStory = (at, from) => `The map only guesses where ${at.name} lies. If the story has not said it, let this reply say in passing, in a few words, how far and which way it is from ${from.join(' or ')}, true to the way travelled.`;

// The same for a spot in a town whose place there is only a guess: the landmark line that answers is put in the town (capture-parts/lines.js).
function askSpot(world, at, town, story) {
    if (town.guessed) return '';
    const spot = world.places.find(place => !place.hidden && place.parent === town.id && place.id !== at.id && !place.guessed && Number.isFinite(place.x));
    if (story) return inStory(at, [town.name, spot?.name].filter(Boolean));
    return `The map only guesses where ${at.name} is. If the story has shown it, write + landmark ${at.name} once, with at: its distance and way in the town, from ${[town.name, spot?.name].filter(Boolean).join(' or ')}. The form: at: 300 m east of ${town.name}.`;
}

/**
 * Asks where the scene's place lies when nothing said it, so the map has only a guess beside the last place ('' when it is known, a pack's, a building,
 * or inside a town whose own point is a guess; a guessed spot in a known town is asked for its way in the town). `pointOf(place)`: its vouched-for point or null; `story`: ask for it in the story, not on a line. It names places
 * the map does know, as an answer told from another guess would place nothing.
 */
export function askWhere(world, here, pointOf, { story = false } = {}) {
    const at = world.find(here);
    const town = at?.guessed && at.atlasId && at.parent && !isIndoors(at.kind) ? world.find(at.parent) : null;
    if (town) return askSpot(world, at, town, story);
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
    if (story) return inStory(at, known);
    return `The map does not know where ${at.name} lies. Write + landmark ${at.name} once, with at: and its distance and way as the story went, from a place the map knows (${known.join(', ')}). The form: at: 5 km east of ${known[0]}.`;
}
