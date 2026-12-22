// Asks the narrator where a new place lies: a reminder each turn, and a question while the map has only a guess for the scene's place. Pure.

/** Ends the "Where places lie" line, each turn: what a place new to the map needs on its line. */
export const NEW_PLACE_AT = 'Going to a place new to the map: its ~ place line must say at: how far and which way from a known one.';

/**
 * Asks where the scene's place lies when nothing said it, so the map has only a guess beside the last place ('' when it is known, a pack's, or
 * inside a town: a landmark line gives a point of its own, not one in the town).
 */
export function askWhere(world, here, pointOf) {
    const at = world.find(here);
    if (!at || !at.atlasId || at.parent || at.name.includes(' / ') || pointOf(at)) return '';
    // (a map with no known point has no place to tell it from)
    if (!world.places.some(place => !place.hidden && pointOf(place))) return '';
    return `The map does not know where ${at.name} lies. Write once, as the story went: + landmark ${at.name} | at: [how many] km [which way] of [a known place].`;
}
