// The job: reading the greeting's start line for a chat's first clock: whether this reply may read it, and what the line gives on the chat's calendar and world.
// The one reader of both `chatStart` hooks (the scene's and the clock's), so they cannot disagree about whether a line is good. Pure on the view it is handed.

import { makeCalendar } from '../../modules/time/calendar.js';
import { SEED_CLAIM, calendarOf, packCalendarOf } from '../../modules/time/tracker/time.js';
import { resolveStartLine } from './resolve.js';

function ask(view, name, args = {}) {
    try { return view.query(name, args); } catch { return null; }
}

// The calendar the clock is seeded on: the one `director.calendar` answers (the same settings and game as `director.seed` reads). With no Director to
// ask, the game's own.
function calendarFor(view) {
    const config = ask(view, 'director.calendar');
    return config ? makeCalendar(config) : calendarOf({}, packCalendarOf((name, args) => view.query(name, args)));
}

/**
 * `view` and `info` are a `chatStart` hook's. → `resolveStartLine`'s `{ greeting, place, problems }`, or null when this reply reads no line: it does not
 * commit, it writes the greeting itself (`info.writesGreeting`), the chat is not under the rule mark `greetingStart`, the reader has written more than one
 * message, the clock is set or `clock:seed` is taken, or message 0 is not the story's or holds nothing like a start line.
 */
export function greetingStartOf(view, info = {}) {
    if (info?.commit !== true || info.writesGreeting === true) return null;
    const text = view?.chat?.greeting;
    if (!text || !/~\s*start/i.test(text)) return null;
    if (view.rule?.('greetingStart') !== true || (view.chat.readers ?? 0) > 1) return null;
    if (Number.isInteger(view.state?.domains?.director?.time?.minutes) || Object.hasOwn(view.state?.meta?.claims ?? {}, SEED_CLAIM)) return null;
    const rows = kind => { const found = ask(view, 'packs.content', { kind }); return Array.isArray(found) ? found : []; };
    return resolveStartLine(text, {
        calendar: calendarFor(view), start: ask(view, 'packs.worldStart')?.date ?? null, world: ask(view, 'packs.selected')?.world ?? null,
        places: rows('places'), regions: rows('regions'),
    });
}
