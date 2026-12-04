// Where things are left (B2, bag-engine item 2): the place a change line names. A `-` or `~` line puts things down with `| left at: <place>`;
// a `+` line picks them up with `| from: <place>`. A place is matched to the atlas place names when one fits (ignoring case and a leading
// "the"); otherwise the name as written is kept. Pure.

import { labelOf } from '../scene/domains/common.js';
import { cleanName } from '../scene/names.js';

const ARTICLE = /^the\s+/i;
const keyOf = text => cleanName(text).replace(ARTICLE, '').trim().toLowerCase();

/** The place a change line names: `left at` on a `-` or `~` line, `from` on a `+` line; null when it names none. */
export function placeOfLine(line) {
    const written = line?.op === '+' ? labelOf(line, 'from') : labelOf(line, 'left at');
    if (written === null) return null;
    return cleanName(written) || null;
}

/** The stored name of a place: the atlas place name (`known`) that the written name matches, else the written name cleaned. */
export function placeName(written, known = []) {
    const key = keyOf(String(written ?? ''));
    if (!key) return null;
    const hit = known.find(name => keyOf(String(name)) === key);
    return hit ?? cleanName(String(written));
}
