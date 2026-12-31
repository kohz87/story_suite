// Checks the scene's record of who is with young (the §2.5 validator).

import { isPlainObject } from '../domains/common.js';
import { trimText } from '../names.js';

export const MAX_EXPECTING = 24;
export const MAX_WORDS = 80;

const words = value => typeof value === 'string' && Array.from(value).length <= MAX_WORDS;
const day = value => value === null || Number.isSafeInteger(value);

/** [] when `slice.expecting` is fine or absent, else plain sentences. */
export function validateExpecting(slice) {
    const rows = slice?.expecting;
    if (rows === undefined) return [];
    if (!isPlainObject(rows)) return ['Who is with young is not a record.'];
    const errors = Object.keys(rows).length > MAX_EXPECTING ? [`At most ${MAX_EXPECTING} can be kept as with young.`] : [];
    for (const row of Object.values(rows)) {
        if (!isPlainObject(row) || !words(row.name) || !row.name.trim() || !words(row.by) || !words(row.kind)) errors.push('A record of someone with young has no name or a text that is too long.');
        else if (!day(row.since) || !day(row.due) || (row.since === null) !== (row.due === null)) errors.push(`${trimText(row.name, 30)}'s dates are not days.`);
    }
    return errors;
}
