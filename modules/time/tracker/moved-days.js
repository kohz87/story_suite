// Story Director v2, tracker part: the Changes-list entry for a time change that moved the story date: "moved 3 days: <old date> → <new date>".

import { heroDate } from './clock-set-parts/date.js';
import { DAY_MINUTES } from './time-parts/limits.js';

// Whole days between two story minutes: the day each one falls on (a minute is a day's start plus its minutes).
const dayOf = abs => Math.floor(abs / DAY_MINUTES);

/**
 * `{ days, text }` when the clock moved forward from story minute `from` to `to` across at least one day boundary, else null (no
 * move, a move within one day, or a move back). `text` is "moved 1 day: June 5, 2023, 11:00 pm → June 6, 2023, 1:00 am" (plural
 * "days" for any other count), with the dates as the hero writes them.
 */
export function movedNote(calendar, from, to) {
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || to <= from) return null;
    const days = dayOf(to) - dayOf(from);
    if (days < 1) return null;
    const unit = days === 1 ? 'day' : 'days';
    return { days, text: `moved ${days} ${unit}: ${heroDate(calendar, from)} → ${heroDate(calendar, to)}` };
}
