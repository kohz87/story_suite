// The story's day as a number, and dates in the story's own calendar read to and written from it, for who is with young.

import { makeCalendar } from '../../time/calendar.js';
import { storyDate } from '../you-parts/age.js';
import { daysOf } from './term.js';

const DAY = 1440;

/** `{ today, month, year, show(day), read(text, past) }`: `today` null while the story has no date; `read` → the day a date, "3 weeks ago" (`past`) or "in 2 months" gives, or null. */
export function dayClock(query) {
    let calendar = null;
    try { calendar = makeCalendar(query('director.calendar', {})); } catch { calendar = null; }
    const date = calendar ? storyDate(query) : null;
    const months = calendar?.config.months ?? [];
    const year = months.reduce((sum, item) => sum + item.days, 0) || 365;
    const month = year / (months.length || 12);
    const today = date ? calendar.dayIndex(calendar.toAbs({ year: date.year, month: date.month - 1, day: date.day })) : null;
    const read = (text, past) => {
        const said = String(text ?? '').trim();
        if (today === null || !said) return null;
        if (/^(?:today|now|just now)$/iu.test(said)) return today;
        let found = null;
        try { found = calendar.parse(said, { reference: today * DAY }); } catch { found = null; }
        if (found && Number.isFinite(found.abs)) {
            const day = calendar.dayIndex(found.abs);
            // (a date without its year is the last one that was, or the next one to come)
            if (found.yearInferred && (past ? day > today : day < today)) {
                const at = calendar.fromAbs(found.abs);
                return calendar.dayIndex(calendar.toAbs({ year: at.year + (past ? -1 : 1), month: at.month, day: at.day }));
            }
            return day;
        }
        const span = daysOf(said, { month, year });
        return span === null ? null : today + (past ? -span : span);
    };
    return { today, month, year, read, show: day => (calendar ? calendar.format(day * DAY, { time: false }) : '') };
}
