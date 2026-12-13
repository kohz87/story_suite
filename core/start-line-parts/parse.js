// The job: reading one start line's words, `~ start [era] date [HH:MM] [| place: <place>]` and the fields of fields.js, into its parts. Syntax only: no calendar and no pack. Pure.

import { foldKey } from '../text.js';
import { START_YOU, readStartField } from './fields.js';
import { isStartText } from './find.js';

const TIME = '(?:\\s+(\\d{1,2}):(\\d{2}))?';
// `599-10-01` or `599-Goldwane-12` (the shape of a `date:` anchor).
const DASHED = new RegExp(`^(\\d{1,6})-(.+?)-(\\d{1,3})${TIME}$`, 'u');
// `Goldwane 12, 599`, for hand writing.
const WRITTEN = new RegExp(`^(\\p{L}.*?)\\s+(\\d{1,3})\\s*,\\s*(\\d{1,6})${TIME}$`, 'u');

// Room for every field at its longest; a longer line (a card is someone else's text) is not read.
const MAX_LINE = 1400;

const bad = (code, message) => ({ ok: false, code, message });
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

const FIELDS = ['place', ...Object.keys(START_YOU), 'money'];

// The `| key: value` fields, in any order, each once. → `{ ok: true, place, extra: { you?, money? } }`.
function readFields(fields) {
    let place = null;
    const extra = {};
    const seen = new Set();
    for (const field of fields) {
        const found = /^\s*([^:]*?)\s*:\s*(.*?)\s*$/u.exec(field);
        if (!found) return bad('START_UNREADABLE', `"${field.trim()}" is not a field; ${SHAPE}`);
        const key = found[1].toLowerCase();
        if (!FIELDS.includes(key)) return bad('START_UNKNOWN_FIELD', `"${found[1]}" is not a field of a start line (${FIELDS.join(', ')}).`);
        if (seen.has(key)) return bad('START_UNREADABLE', key === 'place' ? 'it names a place twice.' : `it gives its ${key} twice.`);
        seen.add(key);
        if (!found[2]) return bad('START_UNREADABLE', `its ${key} is empty.`);
        const read = readStartField(key, found[2]);
        if (read?.problem) return bad('START_UNREADABLE', `its ${key} ${read.problem}`);
        if (!read) place = found[2];
        else if (key === 'money') extra.money = read.value;
        else extra.you = { ...extra.you, [key]: read.value };
    }
    return { ok: true, place, extra };
}

/**
 * `body` is the line from its `~` on; `eras` are the era names it may be written with. → `{ ok: true, era, year, month, day, hour, minute, place }` (`era` '' and
 * `hour`, `minute`, `place` null when not written; `month` is the word as written, a number or a name) or `{ ok: false, code, message }`. Both hold
 * `you` (`{ age?, body?, always?, outfit? }`) and `money` when the line gives them, the second one when its fields could be read.
 */
export function parseStartLine(body, { eras = [] } = {}) {
    const text = String(body ?? '').trim();
    if (text.length > MAX_LINE) return bad('START_UNREADABLE', `it is longer than ${MAX_LINE} characters; ${SHAPE}`);
    if (!isStartText(text) || /[\r\n]/.test(text)) return bad('START_UNREADABLE', `it must be one line; ${SHAPE}`);
    const [head, ...rest] = text.replace(/^~\s*start/i, '').split('|');
    const fields = readFields(rest);
    if (!fields.ok) return fields;
    const { extra } = fields;
    let words = head.trim();
    const era = eraPrefix(words, eras.filter(Boolean));
    words = words.slice(era.length).trim();
    const date = readDate(words);
    if (!date) {
        // One more word before a good date is an era that is not this chat's.
        const other = /^(\S+)\s+(\d{1,6}-.*)$/u.exec(words);
        if (!era && other && readDate(other[2])) return { ...bad('START_ERA', `"${other[1]}" is not this story's era.`), ...extra };
        return { ...bad('START_UNREADABLE', `its date cannot be read; ${SHAPE}`), ...extra };
    }
    if (date.hour !== null && (date.hour > 23 || date.minute > 59)) return { ...bad('START_TIME', 'its time is not a 24-hour time from 00:00 to 23:59.'), ...extra };
    return { ok: true, era, ...date, place: fields.place, ...extra };
}
