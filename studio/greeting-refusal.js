// The job: whether a chat on the open game pack (or the Built-in game) would refuse the start line a greeting's card gets, and why, in words. The line is the
// one Export card writes, read as the chat reads it (core/start-line.js) on that game's calendar with the world's era. Pure.

import { resolveStartLine } from '../core/start-line.js';
import { calendarOf, settingsFrom } from '../modules/time/tracker/time.js';
import { greetingLine, placesOf } from './card-export.js';

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const SAID = /^The greeting's start line was not used: /;

// The chat's calendar for the pair (core/runtime/frame-parts/resolve.js: the game's, with the world's era first), else the built-in one.
function pairCalendar(start, game) {
    const own = isObject(game?.content?.calendar) && Array.isArray(game.content.calendar.months) && game.content.calendar.months.length ? game.content.calendar : null;
    const era = typeof start.date?.era === 'string' ? start.date.era : '';
    return calendarOf(settingsFrom({}), own ? { ...own, era: era || own.era } : { builtIn: true, era });
}

/** `doc`: the world pack; `game`: the open game pack's document, or null. → why a chat would not use the greeting's line, or '' (also when none is written). */
export function greetingRefusal(doc, greeting, game = null) {
    const line = greetingLine(doc, greeting);
    if (!line) return '';
    const start = isObject(doc?.content?.start) ? doc.content.start : {};
    try {
        const read = resolveStartLine(line, { calendar: pairCalendar(start, game), start: isObject(start.date) ? start.date : null, world: doc.id, places: placesOf(doc) });
        return read.greeting ? '' : String(read.problems[0]?.message ?? '').replace(SAID, '');
    } catch {
        return '';   // (a calendar the Studio cannot read yet: the game pack's own check says why)
    }
}
