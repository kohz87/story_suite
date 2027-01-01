// The job: writing a greeting's start line, in the comment form, from the greeting's own date, place and fields and the pack's start for the date and place it leaves out. Pure.

import { writeStartFields } from './fields.js';
import { writeStartGiven } from './given.js';
import { findStartPlace } from './place.js';

const two = value => String(value).padStart(2, '0');
// Words that can stand in the line: they end neither the field nor the comment.
const writable = text => typeof text === 'string' && text.trim() !== '' && !/[|\r\n]|<!--|-->/.test(text);

// How the line names `place`: the first of its name, file id and full id that reads back as that place.
function placeWord(slug, { world, places }) {
    const place = places.find(entry => entry.pack === world && entry.slug === slug);
    if (!place) return null;
    return [place.name, place.slug, place.id].find(word => writable(word) && findStartPlace(word, { world, places }).place === place) ?? null;
}

// The era and the time the greeting leaves out are the pack start's.
function dateWords(date, base) {
    const era = date.era ?? base?.era;
    const own = date.hour !== undefined || date.minute !== undefined;
    const clock = own ? date : base;
    const time = clock?.hour !== undefined || clock?.minute !== undefined ? ` ${two(clock.hour ?? 0)}:${two(clock.minute ?? 0)}` : '';
    return `${writable(era) ? `${era} ` : ''}${date.year}-${two(date.month)}-${two(date.day)}${time}`;
}

/**
 * The start line of the pack greeting `greeting` (`{ date?, place?, you?, money? }`: a date as `start.date` writes it, a place's file id, `you` and `money` as fields.js checks them, `skills` and `items` as given.js does). `start`: the pack's
 * `{ date?, place? }`; `world`: the pack's id; `places`: its places as `packs.content` gives them. What the greeting leaves out is the pack's.
 *
 * → the comment, or '' when no line is written: neither the greeting nor the pack gives a date (a line needs one),
 * the place the greeting names is not one of the pack's, or its `you` or `money` cannot be written. A pack place left out by the greeting that cannot be written is left out of the line.
 */
export function composeStartLine(greeting, { start = null, world = null, places = [] } = {}) {
    const date = greeting.date ?? start?.date;
    if (!date) return '';
    const slug = greeting.place ?? start?.place ?? null;
    const word = slug === null ? null : placeWord(slug, { world, places });
    if (greeting.place && word === null) return '';
    const fields = writeStartFields(greeting);
    const given = writeStartGiven(greeting);
    if (fields === null || given === null) return '';
    return `<!-- ~ start ${dateWords(date, start?.date)}${word === null ? '' : ` | place: ${word}`}${fields}${given} -->`;
}
