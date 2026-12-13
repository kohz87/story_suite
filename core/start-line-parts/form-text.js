// The job: the text the Set start window opens with and Reset puts back: the greeting's own start and the pack's, as the three lines. Pure.

import { findStartLines } from './find.js';
import { parseStartLine } from './parse.js';
import { findStartPlace } from './place.js';
import { resolveStartLine } from './resolve.js';

const two = value => String(value).padStart(2, '0');
const lines = ({ place, date, time }) => [place ? `place: ${place}` : null, date ? `date: ${date}` : null, time ? `time: ${time}` : null].filter(Boolean).join('\n');

// A resolved or pack date (month a number from 1) as the date and time lines write it.
function dated(calendar, date) {
    if (!date) return { date: '', time: '' };
    const month = calendar.config.months[date.month - 1]?.name ?? date.month;
    return { date: `${date.day} ${month} ${date.year}`, time: `${two(date.hour ?? 0)}:${two(date.minute ?? 0)}` };
}

/**
 * `greeting`: message 0's text; `inputs`: startInputs' answer; `home`: the pack's start place's name ('' for none). → `{ current, pack, era, keep? }`: `pack` the
 * pack's own start; `current` the greeting's line (what it leaves out the pack's; a line that cannot be used keeps its own words, to be fixed), the pack's
 * without one; `era` the era its line is written with ('' for none). `keep`: the line's `you` and `money` (fields.js), which the window does not show and Save
 * writes back; only when the line gives any.
 */
export function startFormTexts(greeting, inputs, home = '') {
    const { calendar, start } = inputs;
    const pack = lines({ place: home, ...dated(calendar, start) });
    const line = findStartLines(greeting)[0];
    const parsed = line ? parseStartLine(line.body, { eras: [calendar.config.era, start?.era].filter(Boolean) }) : null;
    const own = { ...(parsed?.you ? { you: parsed.you } : {}), ...(parsed?.money === undefined ? {} : { money: parsed.money }) };
    const keep = Object.keys(own).length ? { keep: own } : {};
    if (!parsed?.ok) return { current: pack, pack, era: '', ...keep };
    const found = resolveStartLine(greeting, inputs);
    if (found.greeting) {
        const named = parsed.place === null ? null : findStartPlace(parsed.place, inputs).place;
        return { current: lines({ place: named?.name ?? home, ...dated(calendar, found.greeting) }), pack, era: parsed.era, ...keep };
    }
    const month = /^\d+$/.test(parsed.month) ? calendar.config.months[Number(parsed.month) - 1]?.name ?? parsed.month : parsed.month;
    const time = parsed.hour === null ? dated(calendar, start).time : `${two(parsed.hour)}:${two(parsed.minute)}`;
    return { current: lines({ place: parsed.place ?? home, date: `${parsed.day} ${month} ${parsed.year}`, time }), pack, era: parsed.era, ...keep };
}
