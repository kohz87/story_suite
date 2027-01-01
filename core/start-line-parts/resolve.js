// The job: reading the start line of a greeting against the chat's calendar and the selected world: where, when and how the story starts, or why the line is not used. Pure.

import { startMinutes } from '../../modules/time/tracker/time.js';
import { foldKey } from '../text.js';
import { findStartLines } from './find.js';
import { parseStartLine } from './parse.js';
import { findStartPlace, scenePlaceOf } from './place.js';

const NOT_USED = 'The greeting\'s start line was not used: ';
const nothing = problems => ({ greeting: null, place: null, problems });
const refused = (code, message, more = []) => nothing([{ code, message: NOT_USED + message }, ...more]);

// The month's index on the calendar (a number is its position, from 1), or -1.
function monthIndex(months, word) {
    if (/^\d+$/.test(word)) return Number(word) >= 1 && Number(word) <= months.length ? Number(word) - 1 : -1;
    return months.findIndex(month => foldKey(month.name) === foldKey(word));
}

// A written date `Month 12, 599` with an unknown era before it reads the era as part of the month's name.
const eraInMonth = (months, word) => { const cut = word.search(/\s/); return cut > 0 && monthIndex(months, word.slice(cut).trim()) >= 0 ? word.slice(0, cut) : ''; };

const isLater = (date, start) => (date.year - start.year || date.month - start.month || date.day - start.day) > 0;

// The line the story counts: the first that stands on a line of its own; `extra` says what else was found.
function counted(text) {
    const lines = findStartLines(text);
    const good = lines.filter(line => line.alone && line.form !== 'open');
    if (good.length) return { line: good[0], extra: good.length > 1 ? [{ code: 'START_SECOND', message: 'The greeting has a second start line; only the first one counts.' }] : [] };
    if (!lines.length) return { line: null, extra: [] };
    const open = lines.some(line => line.form === 'open');
    return { line: null, extra: [open ? { code: 'START_UNREADABLE', message: `${NOT_USED}its comment is never closed (it needs "-->").` } : { code: 'START_NOT_ALONE', message: `${NOT_USED}it must stand on a line of its own.` }] };
}

/**
 * The start line of `text` (message 0 as shown) read against `{ calendar (makeCalendar's, the chat's), start (the world's `start.date` as the pack writes it, the
 * month a number, or null), world (the selected world's id, or null), places, regions (as `packs.content` gives them) }`.
 *
 * → `{ greeting, place, problems }`. `greeting`: `{ year, month (a number from 1), day, hour, minute }`, or null when there is no usable line. `place`:
 * `{ name, kind, region }` when the line names one, else null (the pack's start place stays). `you`, `money` (fields.js), `skills` and `items` (given.js) are there only when the line gives them. `problems`: `[{ code, message }]`. A line with anything wrong
 * is not used at all. No line: no greeting and no problem.
 */
export function resolveStartLine(text, { calendar, start = null, world = null, places = [], regions = [] }) {
    const { line, extra } = counted(text);
    if (!line) return nothing(extra);
    const refuse = (code, message) => refused(code, message, extra);
    const read = parseStartLine(line.body, { eras: [calendar.config.era, start?.era].filter(Boolean) });
    if (!read.ok) return refuse(read.code, read.message);
    const { months } = calendar.config;
    const index = monthIndex(months, read.month);
    const calendarSays = `this story's calendar has the months ${months.map(month => month.name).join(', ')}.`;
    if (index < 0) {
        const era = eraInMonth(months, read.month);
        return era ? refuse('START_ERA', `"${era}" is not this story's era.`) : refuse('START_DATE', `"${read.month}" is not a month here; ${calendarSays}`);
    }
    const time = read.hour === null ? { hour: start?.hour ?? 0, minute: start?.minute ?? 0 } : { hour: read.hour, minute: read.minute };
    const greeting = { year: read.year, month: index + 1, day: read.day, ...time };
    if (startMinutes(calendar, { ...greeting, month: months[index].name }) === null) return refuse('START_DATE', `${months[index].name} ${read.day}, ${read.year} is not a date on this story's calendar.`);
    if (start && isLater(greeting, start)) return refuse('START_LATER', 'its date is after the day the world starts on; a story can start on that day or earlier.');
    const own = { ...(read.you ? { you: read.you } : {}), ...(read.money === undefined ? {} : { money: read.money }), ...(read.skills ? { skills: read.skills } : {}), ...(read.items ? { items: read.items } : {}) };
    if (read.place === null) return { greeting, place: null, problems: extra, ...own };
    if (!world) return refuse('START_NO_WORLD', 'it names a place, and no world is selected.');
    const found = findStartPlace(read.place, { world, places });
    if (found.ambiguous) return refuse('START_PLACE_AMBIGUOUS', `"${read.place}" fits more than one place (${found.ambiguous.join(', ')}); write the place's id.`);
    if (!found.place) return refuse('START_PLACE', `the selected world has no place "${read.place}".`);
    return { greeting, place: scenePlaceOf(found.place, regions), problems: extra, ...own };
}
