// A birthday the story writes in its calendar's own month names ("March 12", "12th of March", with or without a year), read as a date on NPC State's calendar.
import { getActiveCalendarConfig, storyStartDate } from '../../calendar/calendar.js';
import { makeCalendar } from '../../../time/calendar.js';

const DAY = '(\\d{1,3})(?:st|nd|rd|th)?';
const YEAR = '(?:\\s*,?\\s*(-?\\d{1,9}))?';
const MONTH_FIRST = new RegExp(`^(?<month>\\D+?)\\s+${DAY}${YEAR}$`, 'iu');
const DAY_FIRST = new RegExp(`^${DAY}\\s+(?:of\\s+)?(?<month>\\D+?)${YEAR}$`, 'iu');
const LEAP_YEAR = 2000;   // (stands in for "no year", so a leap day can be read)

// Whether the story calendar has that day in that month of that year (a leap day only with leap years, and a year given only in a leap year).
function hasDay(storyCalendar, month, day, year) {
    const key = name => String(name ?? '').trim().toLowerCase();
    const at = Array.isArray(storyCalendar?.months) ? storyCalendar.months.findIndex(item => key(item?.name) === key(month)) : -1;
    return at >= 0 && day >= 1 && day <= makeCalendar({ ...storyCalendar, preset: 'custom' }).daysInMonth(year, at);
}

/** `storyCalendar` is Story Director's (`{ months, leapYears }`). → the date, or null when it is no date there or NPC State's calendar cannot hold it. */
export function storyBirthday(text, storyCalendar) {
    const words = String(text ?? '').trim().replace(/\.$/, '');
    const first = MONTH_FIRST.exec(words);
    const second = first ? null : DAY_FIRST.exec(words);
    const match = first ?? second;
    if (!match) return null;
    const month = match.groups.month.trim().replace(/,$/, '');
    const [day, year] = first ? [match[2], match[3]] : [match[1], match[3]];
    const counted = year === undefined ? LEAP_YEAR : Number(year);
    if (!hasDay(storyCalendar, month, Number(day), counted)) return null;
    const date = storyStartDate({ year: counted, month, day: Number(day) }, storyCalendar, getActiveCalendarConfig());
    return date && year === undefined ? { ...date, era: '', year: null } : date;
}
