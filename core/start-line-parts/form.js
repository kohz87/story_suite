// The job: reading the three lines the reader types in the Set start window (`place:`, `date:`, `time:`) against the chat's calendar and world, into the
// start line Save writes, or into what is wrong on which line, in plain words. Pure.

import { foldKey, oneLine } from '../text.js';
import { startMinutes } from '../../modules/time/tracker/time.js';
import { composeStartLine } from './compose.js';
import { findStartPlace, scenePlaceOf } from './place.js';
import { resolveStartLine } from './resolve.js';
import { nearestPlace } from './nearest.js';

const KEYS = ['place', 'date', 'time'];
const DATE = /^(\d{1,3})\s+(.+?)\s+(\d{1,6})$/u;
const TIME = /^(\d{1,2}):(\d{2})$/;

// `{ place, date, time }`, each `{ line, value }` of a written line, and the lines that are none of them.
function split(text) {
    const found = {};
    const errors = [];
    String(text ?? '').split(/\r\n?|\n/).forEach((raw, at) => {
        const line = at + 1;
        if (!raw.trim()) return;
        const part = /^\s*([a-z]+)\s*:(.*)$/i.exec(raw);
        const key = part?.[1].toLowerCase();
        if (!KEYS.includes(key)) errors.push({ line, message: 'write a place:, date: or time: line.' });
        else if (found[key]) errors.push({ line, message: `there is already a ${key}: line.` });
        else if (part[2].trim()) found[key] = { line, value: part[2].trim() };
    });
    return { found, errors };
}

function readPlace(entry, { world, places }) {
    if (!world) return { message: 'no world is selected, so no place can be named.' };
    const found = findStartPlace(entry.value, { world, places });
    if (found.place) return { place: found.place };
    if (found.ambiguous) return { message: `"${entry.value}" fits more than one place (${found.ambiguous.join(', ')}). Pick it from Places…` };
    const near = nearestPlace(entry.value, { world, places });
    return { message: `no place called "${entry.value}".${near ? ` Did you mean ${near}?` : ''}` };
}

function readDate(entry, calendar) {
    const part = DATE.exec(oneLine(entry.value));
    const { months } = calendar.config;
    if (!part) return { message: `write the date as day, month, year, like "1 ${months[0].name} 600".` };
    const index = months.findIndex(month => foldKey(month.name) === foldKey(part[2]));
    if (index < 0) return { message: `no month called "${part[2]}". The months are ${months.map(month => month.name).join(', ')}.` };
    const [day, year] = [Number(part[1]), Number(part[3])];
    const days = calendar.daysInMonth(year, index);
    if (day < 1 || day > days) return { message: `${months[index].name} ${day < 1 ? 'starts at day 1' : `has ${days} days`}.` };
    return { date: { year, month: index + 1, day } };
}

function readTime(entry) {
    const part = TIME.exec(entry.value);
    if (!part || Number(part[1]) > 23 || Number(part[2]) > 59) return { message: 'write the time as HH:MM, from 00:00 to 23:59.' };
    return { time: { hour: Number(part[1]), minute: Number(part[2]) } };
}

// A date on the calendar in words, "1 October 611".
const written = (calendar, date) => `${date.day} ${calendar.config.months[date.month - 1]?.name ?? date.month} ${date.year}`;

// The engine's own reading of the composed line, as a message on the line it is about.
function engineSays(problem, found, inputs) {
    const at = key => found[key]?.line ?? found.date?.line ?? 1;
    if (problem.code === 'START_LATER') return { line: at('date'), message: `the story can start on ${written(inputs.calendar, inputs.start)} or earlier.` };
    const key = problem.code.startsWith('START_PLACE') || problem.code === 'START_NO_WORLD' ? 'place' : problem.code === 'START_TIME' ? 'time' : 'date';
    return { line: at(key), message: problem.message.replace(/^[^:]*: /, '') };
}

/**
 * `text` as typed; `inputs` is startInputs' answer; `era` the era the greeting's line is written with ('' for the pack's);
 * `keep` its `you`, `money`, `skills` and `items` (startFormTexts), written back as they are. →
 * `{ errors: [{ line, message }], keys: [written keys], comment, start: { minutes (null: no date to give), place ({ name, kind, region } or null: the pack's) } }`.
 * `comment` is the start line Save writes ('' for none: nothing written and no start date to write); it is '' while there are errors.
 */
export function readStartForm(text, inputs, { era = '', keep = {} } = {}) {
    const { calendar, start, world, places, regions } = inputs;
    const { found, errors } = split(text);
    const read = {
        place: found.place ? readPlace(found.place, inputs) : {},
        date: found.date ? readDate(found.date, calendar) : {},
        time: found.time ? readTime(found.time) : {},
    };
    for (const key of KEYS) if (read[key].message) errors.push({ line: found[key].line, message: read[key].message });
    const keys = KEYS.filter(key => found[key]);
    const place = read.place.place ?? null;
    const base = read.date.date ?? (start ? { year: start.year, month: start.month, day: start.day } : null);
    const date = base ? { ...base, ...(read.time.time ?? {}), ...(era ? { era } : {}) } : null;
    // (the greeting's other fields need a line, and a line needs a date)
    if (!date && !found.date && (keys.length || Object.keys(keep).length)) errors.push({ line: found[keys[0]]?.line ?? 1, message: 'this world has no start date: add a date: line.' });
    let comment = '';
    let minutes = null;
    if (date && !errors.length) {
        comment = composeStartLine({ ...keep, date, ...(place ? { place: place.slug } : {}) }, { start: start ? { date: start } : null, world, places });
        const checked = comment ? resolveStartLine(comment, inputs) : null;
        if (!checked) errors.push({ line: found.place?.line ?? 1, message: 'that place cannot be written in a start line.' });
        else if (!checked.greeting) errors.push(engineSays(checked.problems[0], found, inputs));
    }
    if (date) {
        const time = read.time.time ?? { hour: start?.hour ?? 0, minute: start?.minute ?? 0 };
        minutes = startMinutes(calendar, { ...date, ...time, month: calendar.config.months[date.month - 1]?.name });
    }
    errors.sort((a, b) => a.line - b.line);
    return { errors, keys, comment: errors.length ? '' : comment, start: { minutes, place: place ? scenePlaceOf(place, regions) : null } };
}
