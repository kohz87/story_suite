// The job: checking a format 4 world pack's `content.start` beyond `start.world`: the keys it may hold, `date` (the world's "now": era, year, month number, day, hour, minute),
// `place` (a place id of this pack), and the card's `greetings` and `card` (start-greetings.js; checked and not kept: the game never reads them).

import { WORLD_START_FIELDS } from '../../limits.js';
import { isObject } from '../core.js';
import { checkStartCard, checkStartGreetings } from './start-greetings.js';
import { checkStartDate, checkStartPlace } from './start-values.js';

// Says a Problem for a key `start` may not hold (with a pointer for the format 3 ones). `say(field, message, code)` is rooted at `content.start`.
function checkStartKeys(start, say) {
    for (const key of Object.keys(start)) {
        if (WORLD_START_FIELDS.keys.includes(key)) continue;
        const moved = Object.hasOwn(WORLD_START_FIELDS.moved, key) ? WORLD_START_FIELDS.moved[key] : '';
        say(key, `"${key}" is not a world start field (${WORLD_START_FIELDS.keys.join(', ')})${moved ? `: ${moved}` : ''}.`, 'UNKNOWN_FIELD');
    }
}

/** The date and place of `content.start` (`raw`, whatever the file gave) → `{ date?, place? }` kept; every Problem is added. `places`: the kept places. */
export function checkStartV4(raw, places, add, warn = () => {}) {
    const say = (field, message, code = 'BAD_RECORD') => add(code, `content.start${field ? `.${field}` : ''}`, `The start: ${message}`);
    if (!isObject(raw)) return say('', 'content.start must be an object like { "date": { … }, "place": "<place id>", "world": { … } }.', 'BAD_CONTENT'), {};
    checkStartKeys(raw, say);
    const date = raw.date === undefined ? null : checkStartDate(raw.date, say);
    const place = raw.place === undefined ? null : checkStartPlace(raw.place, places, say);
    if (raw.greetings !== undefined) checkStartGreetings(raw.greetings, { places, startDate: date, hasDate: raw.date !== undefined, say, warn });
    if (raw.card !== undefined) checkStartCard(raw.card, say);
    // Only what the game reads is kept: the normalized pack, and so the chat frame's hash, does not hold the card's greetings.
    return { ...(date ? { date } : {}), ...(place ? { place } : {}) };
}
