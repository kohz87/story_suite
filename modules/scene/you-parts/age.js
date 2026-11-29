// {{user}}'s age (rule mark `youBody`): the birth date the first stated age gives on the story's dated clock, the age on a later date, and its life stage. Pure on the
// query it is handed: a step reads the clock and the chat's own calendar as they stand inside it, never anything of the running app.

import { makeCalendar } from '../../time/calendar.js';

const AGE = /^(\d{1,3})(?:\s*(?:years?(?:[\s-]+old)?|yrs?|yo))?\.?$/iu;

/** The story date (`{ year, month, day }`, month from 1) at `minutes` (left out: now), or null while the clock is unset or, now, only a time of day. */
export function storyDate(query, minutes = null) {
    try {
        let at = minutes;
        if (!Number.isInteger(at)) {
            const clock = query('director.time', {});
            if (!Number.isInteger(clock?.minutes) || clock.fromDefault === true) return null;
            at = clock.minutes;
        }
        const config = query('director.calendar', {});
        if (!config) return null;
        const parts = makeCalendar(config).fromAbs(at);
        return { year: parts.year, month: parts.month + 1, day: parts.day };
    } catch {
        return null;
    }
}

/** Whole years from `born` to `date`, or null when `date` is before the birth. */
export function ageOn(born, date) {
    if (!born || !date) return null;
    const before = date.month < born.month || (date.month === born.month && date.day < born.day);
    const age = date.year - born.year - (before ? 1 : 0);
    return age >= 0 ? age : null;
}

/** Under 13 'child', 13-15 'young teen', 16-17 'teen', 18 and over 'adult', 60 and over 'elder'. */
export const stageOf = age => (age >= 60 ? 'elder' : age >= 18 ? 'adult' : age >= 16 ? 'teen' : age >= 13 ? 'young teen' : 'child');

/**
 * What a story's `age:` comes to: `{ born }` the first time (that age, counted back from today's date, which stands for the birthday), `{}` when it agrees with the birth
 * date already kept, else `{ problem }`: not a number of years, no dated clock yet, or another age than the kept one.
 */
export function bornFrom(text, held, query) {
    const found = AGE.exec(String(text ?? '').trim());
    if (!found) return { problem: 'Your age is a number of years (~ you age: 12), so "age" was not used.' };
    const age = Number(found[1]);
    const date = storyDate(query);
    if (held) {
        const kept = ageOn(held, date);
        if (kept === age) return {};
        return { problem: `Your birth date is already kept from the first age the story gave${kept === null ? '' : ` (you are ${kept} now)`}, so "age" was not used.` };
    }
    if (!date) return { problem: 'The story has no date yet, so "age" was not kept; give it again once the story has a date.' };
    return { born: { year: date.year - age, month: date.month, day: date.day } };
}
