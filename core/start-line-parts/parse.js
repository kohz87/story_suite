// The job: reading one start line's words, `~ start [era] date [HH:MM] [| place: <place>]` and the fields of fields.js, into its parts. Syntax only: no calendar and no pack. Pure.

import { foldKey } from '../text.js';
import { START_YOU, readStartField } from './fields.js';
import { START_GIVEN, readStartGiven } from './given.js';
import { isStartText } from './find.js';

const TIME = '(?:\\s+(\\d{1,2}):(\\d{2}))?';
// `599-10-01` or `599-Goldwane-12` (the shape of a `date:` anchor).
const DASHED = new RegExp(`^(\\d{1,6})-(.+?)-(\\d{1,3})${TIME}$`, 'u');
// `Goldwane 12, 599`, for hand writing.
const WRITTEN = new RegExp(`^(\\p{L}.*?)\\s+(\\d{1,3})\\s*,\\s*(\\d{1,6})${TIME}$`, 'u');

// Room for every field at its longest; a longer line (a card is someone else's text) is not read.
const MAX_LINE = 5000;

const bad = (code, message) => ({ ok: false, code, message, wrong: [message] });
const SHAPE = 'write it like "~ start CY 599-10-01 07:00 | place: <place>".';

// `{ year, month (the word as written), day, hour, minute }` (hour and minute null when no time is written), or null.
function readDate(text) {
    const dashed = DASHED.exec(text);
    const found = dashed ?? WRITTEN.exec(text);
    if (!found) return null;
    const [year, month, day] = dashed ? [found[1], found[2], found[3]] : [found[3], found[1], found[2]];
    const [hour, minute] = [found[4], found[5]].map(part => (part === undefined ? null : Number(part)));
    return { year: Number(year), month: month.trim(), day: Number(day), hour, minute };
}

// The era written before the date: one of `eras` (longest first, letter case ignored), else ''.
function eraPrefix(text, eras) {
    for (const era of [...eras].sort((a, b) => b.length - a.length)) {
        const head = text.slice(0, era.length);
        if (foldKey(head) === foldKey(era) && /^\s/.test(text.slice(era.length))) return head;
    }
    return '';
}

const FIELDS = ['place', ...Object.keys(START_YOU), 'money', ...Object.values(START_GIVEN).map(given => given.word)];

// One more `skill:` or `item:` field, which may be written again for the next one.
function addGiven(extra, { list, entry, problem }, say) {
    const { word, count } = START_GIVEN[list];
    const held = extra[list] ?? [];
    if (problem) say('START_UNREADABLE', `its ${word} ${problem}`);
    else if (held.some(other => foldKey(other.name) === foldKey(entry.name))) say('START_UNREADABLE', `it gives the ${word} "${entry.name}" twice.`);
    else if (held.length >= count) say('START_UNREADABLE', `it gives more than ${count} ${list}.`);
    else extra[list] = [...held, entry];
}

// The `| key: value` fields, in any order, each once (but `skill` and `item`). → `{ place, extra: { you?, money?, skills?, items? }, wrong: [{ code, message }] }`: what could be read, and what is wrong with the rest.
function readFields(fields) {
    let place = null;
    const extra = {};
    const wrong = [];
    const seen = new Set();
    const say = (code, message) => wrong.push({ code, message });
    for (const field of fields) {
        const found = /^\s*([^:]*?)\s*:\s*(.*?)\s*$/u.exec(field);
        if (!found) { say('START_UNREADABLE', `"${field.trim()}" is not a field; ${SHAPE}`); continue; }
        const key = found[1].toLowerCase();
        if (!FIELDS.includes(key)) { say('START_UNKNOWN_FIELD', `"${found[1]}" is not a field of a start line (${FIELDS.join(', ')}).`); continue; }
        const given = found[2] ? readStartGiven(key, found[2]) : null;
        if (given) { addGiven(extra, given, say); continue; }
        if (seen.has(key)) { say('START_UNREADABLE', key === 'place' ? 'it names a place twice.' : `it gives its ${key} twice.`); continue; }
        seen.add(key);
        if (!found[2]) { say('START_UNREADABLE', `its ${key} is empty.`); continue; }
        const read = readStartField(key, found[2]);
        if (read?.problem) say('START_UNREADABLE', `its ${key} ${read.problem}`);
        else if (!read) place = found[2];
        else if (key === 'money') extra.money = read.value;
        else extra.you = { ...extra.you, [key]: read.value };
    }
    return { place, extra, wrong };
}

/**
 * `body` is the line from its `~` on; `eras` are the era names it may be written with. → `{ ok: true, era, year, month, day, hour, minute, place }` (`era` '' and
 * `hour`, `minute`, `place` null when not written; `month` is the word as written, a number or a name) or, with anything wrong, `{ ok: false, code, message,
 * wrong: [every message], … }` with the parts that could be read (a date that could not has no `year`), for the Set start window: the story never uses them.
 * Both hold `you` (`{ age?, body?, always?, outfit? }`) and `money` when the line gives them, and `skills` and `items` (given.js).
 */
export function parseStartLine(body, { eras = [] } = {}) {
    const text = String(body ?? '').trim();
    if (text.length > MAX_LINE) return bad('START_UNREADABLE', `it is longer than ${MAX_LINE} characters; ${SHAPE}`);
    if (!isStartText(text) || /[\r\n]/.test(text)) return bad('START_UNREADABLE', `it must be one line; ${SHAPE}`);
    const [head, ...rest] = text.replace(/^~\s*start/i, '').split('|');
    const { place, extra, wrong } = readFields(rest);
    let words = head.trim();
    const era = eraPrefix(words, eras.filter(Boolean));
    words = words.slice(era.length).trim();
    const date = readDate(words);
    if (!date) {
        // One more word before a good date is an era that is not this chat's.
        const other = /^(\S+)\s+(\d{1,6}-.*)$/u.exec(words);
        wrong.push(!era && other && readDate(other[2]) ? { code: 'START_ERA', message: `"${other[1]}" is not this story's era.` } : { code: 'START_UNREADABLE', message: `its date cannot be read; ${SHAPE}` });
    } else if (date.hour !== null && (date.hour > 23 || date.minute > 59)) {
        wrong.push({ code: 'START_TIME', message: 'its time is not a 24-hour time from 00:00 to 23:59.' });
        Object.assign(date, { hour: null, minute: null });
    }
    const read = { era, ...date, place, ...extra };
    return wrong.length ? { ok: false, ...wrong[0], wrong: wrong.map(item => item.message), ...read } : { ok: true, ...read };
}
