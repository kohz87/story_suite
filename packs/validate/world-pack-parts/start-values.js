// The job: checking one start date and one start place as a world pack writes them (`start.date`, `start.place`, and a greeting's own). Range checks only:
// the month count and the day count belong to the calendar of the paired game pack (checkPairing).

import { SLUG, WORLD_START_FIELDS } from '../../limits.js';
import { isObject } from '../core.js';

// An era is not a cast text: its 40 counts characters.
const eraText = value => typeof value === 'string' && value.trim().length > 0 && [...value].length <= 40 && !/[<>{}]/.test(value);
const NUMBERS = { year: [0, 999999], month: [1, 99], day: [1, 999], hour: [0, 99], minute: [0, 999] };

/** A date as `start.date` writes it → the kept `{ era?, year, month, day, hour?, minute? }`, or null. `name`: what the messages call it. */
export function checkStartDate(value, say, name = 'start.date') {
    if (!isObject(value)) return say('date', `${name} must be { "era": "CY", "year": 611, "month": 10, "day": 1, "hour": 7 } (the month is a number).`), null;
    let good = true;
    const bad = (field, message) => { good = false; say(`date.${field}`, message); };
    for (const key of Object.keys(value)) if (!WORLD_START_FIELDS.date.includes(key)) bad(key, `"${key}" is not a ${name} field (${WORLD_START_FIELDS.date.join(', ')}).`);
    const out = {};
    if (value.era !== undefined) { if (eraText(value.era)) out.era = value.era.trim(); else bad('era', 'era must be plain text of 1 to 40 characters.'); }
    for (const [field, [low, high]] of Object.entries(NUMBERS)) {
        if (value[field] === undefined) { if (['year', 'month', 'day'].includes(field)) bad(field, `${field} is required.`); continue; }
        if (!Number.isInteger(value[field]) || value[field] < low || value[field] > high) bad(field, `${field} must be a whole number from ${low} to ${high}${field === 'month' ? ' (a number; the paired game pack\'s calendar names it)' : ''}.`);
        else out[field] = value[field];
    }
    return good ? out : null;
}

/** A place as `start.place` names it → the place id, or null: it must be the id (slug) of a place this pack declares. `places`: the kept places. */
export function checkStartPlace(value, places, say, name = 'start.place') {
    if (typeof value !== 'string' || !SLUG.test(value)) return say('place', `${name} must be a place id (lower-case-with-hyphens), like "bluewatch-village-guild-office".`), null;
    if (!places.some(place => place.slug === value)) return say('place', `${name} names "${value}", which is not the id of a place in this pack.`, 'UNKNOWN_REF'), null;
    return value;
}
