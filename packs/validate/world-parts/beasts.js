// Checking the beasts a region or place names.

import { BEAST_LIMITS } from '../../limits.js';
import { foldKey, oneLine } from '../../../core/text.js';

/** The `beasts` of `record` (a region or a place), checked: `{ beasts? }` with the names tidied and said once; an empty list is kept (a place with none to tell). `say(field, message)` reports a fault. */
export function checkBeasts(record, say) {
    const list = record.beasts;
    if (list === undefined) return {};
    if (!Array.isArray(list) || list.length > BEAST_LIMITS.kinds || list.some(name => typeof name !== 'string' || !name.trim() || name.length > BEAST_LIMITS.name || /[.:;,\n]/.test(name))) {
        say('beasts', `beasts must be a list of at most ${BEAST_LIMITS.kinds} names like "dire wolves", each at most ${BEAST_LIMITS.name} characters, with no comma, colon, semicolon or full stop.`);
        return {};
    }
    return { beasts: [...new Map(list.map(name => [foldKey(name), oneLine(name, BEAST_LIMITS.name)])).values()] };
}
