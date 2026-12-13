// Checking what a region or place makes and lacks.

import { TRADE_FIELDS, TRADE_LIMITS } from '../../limits.js';
import { foldKey, oneLine } from '../../../core/text.js';

/** The `makes` and `lacks` of `record` (a region or a place), checked: `{ makes?, lacks? }` with the names tidied and said once. `say(field, message)` reports a fault. */
export function checkTrade(record, say) {
    const out = {};
    for (const field of TRADE_FIELDS) {
        const list = record[field];
        if (list === undefined) continue;
        if (!Array.isArray(list) || list.length > TRADE_LIMITS.goods || list.some(name => typeof name !== 'string' || !name.trim() || name.length > TRADE_LIMITS.name || /[.:;,\n]/.test(name))) {
            say(field, `${field} must be a list of at most ${TRADE_LIMITS.goods} goods like "salt fish", each at most ${TRADE_LIMITS.name} characters, with no comma, colon, semicolon or full stop.`);
            continue;
        }
        const names = new Map(list.map(name => [foldKey(name), oneLine(name, TRADE_LIMITS.name)]));
        if (names.size) out[field] = [...names.values()];
    }
    const both = (out.makes ?? []).find(name => (out.lacks ?? []).some(other => foldKey(other) === foldKey(name)));
    if (both) say('lacks', `"${both}" is in both makes and lacks.`);
    return out;
}
