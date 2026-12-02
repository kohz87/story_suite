// A free-form Bag category path (H17): "Gear / Weapons / Bows", at most three levels, each level a name of at most 40 characters. Blank
// levels are dropped ("Gear //  / Bows" is "Gear / Bows"), spaces are collapsed, and an empty path means the item's kind group. Pure.

import { cleanName } from '../scene/names.js';

export const BAG_PATH_DEPTH = 3;
export const BAG_SEGMENT_MAX = 40;

/**
 * Reads a path the reader typed: `{ ok: true, path: [name, ...] }` (`[]` for blank text) or `{ ok: false, reason }` naming the rule it breaks
 * (too deep, or a level too long). A level keeps the reader's letters and case; the name's whitespace is cleaned as a name is.
 */
export function parseBagPath(text) {
    const levels = String(text ?? '').split('/').map(level => cleanName(level)).filter(level => level);
    if (levels.length > BAG_PATH_DEPTH) return { ok: false, reason: `A category has up to ${BAG_PATH_DEPTH} levels (Gear / Weapons / Bows).` };
    const long = levels.find(level => [...level].length > BAG_SEGMENT_MAX);
    if (long !== undefined) return { ok: false, reason: `Each level of a category is 1 to ${BAG_SEGMENT_MAX} characters.` };
    return { ok: true, path: levels };
}

/** A path as the text the Bag shows and the window types: levels joined by " / ". An empty path is ''. */
export function pathText(path) {
    return Array.isArray(path) ? path.join(' / ') : '';
}
