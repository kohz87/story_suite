// Story Director v2, part **cast**: who of the packs' cast is not in the story yet on its date, not born or before the day they appear (a prologue chat, rule mark `prologueStart`). Pure on the query it is handed.
//
// A world cast entry's `birthday` may end in a year ("10 27, 593" or "Icewane 27, 593"). Someone born in a later year than the story's, or later this year (a month the
// calendar knows), is not born yet. A birthday with no year never holds anyone back, and neither does an unset or undated clock.
// An entry's `appears` ("10 1, 611") holds the person back in the same way until that day, however old they are, but only in a chat that began with the field in its
// pack (`slice.appears`, set by the chat's first `cast.sync`): an older chat reads as it did when a pack gains it. Below, "unborn" means either.

import { makeCalendar } from '../../../time/calendar.js';
import { ask } from './query.js';

const BIRTH = /^(\d{1,2}|\p{L}[\p{L}'’ -]{0,39}) (\d{1,3}), (\d{1,6})$/u;

// The dates in the entry's `fields` that hold its person back, `{ month, day, year }` each (`month` as written; a date with no year is none).
function datesIn(entry, fields) {
    return fields.map(field => entry?.raw?.[field]).map(text => BIRTH.exec(typeof text === 'string' ? text.trim() : ''))
        .filter(Boolean).map(found => ({ month: found[1], day: Number(found[2]), year: Number(found[3]) }));
}
// The same for a chat: its birthday, and `appears` where the chat honours it.
const datesOf = (entry, appears) => datesIn(entry, appears ? ['birthday', 'appears'] : ['birthday']);

/** Whether this entry's `field` ('birthday' or 'appears') names a date, with its year, that can hold its person back. */
export const holdsBack = (entry, field) => datesIn(entry, [field]).length > 0;

// The story date now on the chat's calendar (`month` from 1), or null while the clock is unset or only a time of day.
function todayOf(query) {
    const clock = ask(query, 'director.time', {}, null);
    if (!Number.isInteger(clock?.minutes) || clock.fromDefault === true) return null;
    const config = ask(query, 'director.calendar', {}, null);
    if (!config) return null;
    try {
        const calendar = makeCalendar(config);
        const at = calendar.fromAbs(clock.minutes);
        return { year: at.year, month: at.month + 1, day: at.day, months: calendar.config.months };
    } catch {
        return null;
    }
}

function laterThan(birth, today) {
    if (birth.year !== today.year) return birth.year > today.year;
    const month = /^\d+$/.test(birth.month) ? Number(birth.month) : today.months.findIndex(each => each.name.toLowerCase() === birth.month.toLowerCase()) + 1;
    return month >= 1 && (month > today.month || (month === today.month && birth.day > today.day));
}

/**
 * For the world's daily step: `(castId, storyDay) => boolean`, whether that world cast person (`worldCast`, the pack entries) is not in the story yet on that day, on the
 * calendar `config`; null (nobody is held back) unless the cast slice is a prologue chat's (`slice.prologue`).
 */
export function unbornOnDay(slice, worldCast, config) {
    if (slice?.prologue !== true || !config || !Array.isArray(worldCast)) return null;
    const dates = new Map(worldCast.map(entry => [entry?.id, datesOf({ raw: entry }, slice.appears === true)]));
    let calendar;
    try { calendar = makeCalendar(config); } catch { return null; }
    return (id, day) => {
        const own = dates.get(id);
        if (!own?.length) return false;
        const at = calendar.fromAbs(day * 1440);
        const today = { year: at.year, month: at.month + 1, day: at.day, months: calendar.config.months };
        return own.some(date => laterThan(date, today));
    };
}

/** → `(entry, appears) => boolean`: whether that cast entry's person is not in the story yet on its date (`appears`: the chat honours that field). The date is asked once, and only for an entry that names one. */
export function unbornTest(query) {
    let today;
    return (entry, appears = false) => {
        const own = datesOf(entry, appears);
        if (!own.length) return false;
        if (today === undefined) today = todayOf(query);
        return today !== null && own.some(date => laterThan(date, today));
    };
}

/** Whether a prologue chat (`slice.prologue`, and `slice.appears` for that field, set by `cast.sync`) holds this entry's person back. Asked for unmet people only. */
export const heldBack = (slice, cast, entry) => slice?.prologue === true && cast?.unborn?.(entry, slice.appears === true) === true;
