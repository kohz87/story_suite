// Story Director v2, part **cast**: who of the packs' cast is not yet born on the story date (a prologue chat, rule mark `prologueStart`). Pure on the query it is handed.
//
// A world cast entry's `birthday` may end in a year ("10 27, 593" or "Icewane 27, 593"). Someone born in a later year than the story's, or later this year (a month the
// calendar knows), is not born yet. A birthday with no year never holds anyone back, and neither does an unset or undated clock.

import { makeCalendar } from '../../../time/calendar.js';
import { ask } from './query.js';

const BIRTH = /^(\d{1,2}|\p{L}[\p{L}'’ -]{0,39}) (\d{1,3}), (\d{1,6})$/u;

/** `{ month, day, year }` of a birthday that names its year (`month` as written), else null. */
export function birthOf(entry) {
    const found = BIRTH.exec(typeof entry?.raw?.birthday === 'string' ? entry.raw.birthday.trim() : '');
    return found ? { month: found[1], day: Number(found[2]), year: Number(found[3]) } : null;
}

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

/** → `entry => boolean`: whether that cast entry's person is not born yet on the story date. The date is asked once, and only for an entry that names a birth year. */
export function unbornTest(query) {
    let today;
    return entry => {
        const birth = birthOf(entry);
        if (!birth) return false;
        if (today === undefined) today = todayOf(query);
        return today !== null && laterThan(birth, today);
    };
}

/** Whether a prologue chat (`slice.prologue`, set by `cast.sync`) holds this entry's person back until born. Asked for unmet people only. */
export const heldBack = (slice, cast, entry) => slice?.prologue === true && cast?.unborn?.(entry) === true;
