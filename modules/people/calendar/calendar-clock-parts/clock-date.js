// The hosted story date: Story Director's clock on Delta's calendar, with the manual-clock fallback.
import { getActiveCalendarConfig, normalizeCalendarConfig, normalizeMonthKey } from '../calendar-config.js';
import { currentCalendarDate, normalizeCalendarDate } from '../calendar-date.js';
import { GREGORIAN_DAYS, storyClockParts } from './shared-minutes.js';
import { readStoryClock, storyClockMode } from './clock-source.js';

/**
 * The date Story Director's clock (`{ minutes, calendar }`) is on Delta's calendar `config`, or null when
 * Delta cannot write it there. Delta keeps its own calendar (its prompts' birthday shape and era are
 * unchanged), so the clock is used only where both calendars agree:
 * - Delta with no calendar of its own (numeric Gregorian dates): a calendar of twelve months of the
 *   Gregorian lengths, with leap years, or one that names them January to December (a game pack's, which
 *   may leave leap years out: every date of it is a Gregorian date) → { era: '', year, month: 'MM', day };
 *   in the step of a reply without the `ageAnchor` mark, only the one with leap years (0.1.8's rule);
 * - Delta's own months: Story Director's must be the same months (names, ignoring case, and lengths, in
 *   order) → { era: Delta's era, year, month: its name, day }; a leap day Delta's calendar has not got
 *   (the 29th of a 28-day month) gives null for that day.
 * Any other pair (a pack's calendar on one side only) gives null: Delta's own dates stand.
 */
export function storyClockDate(clock = null, config = null) {
    return onOwnCalendar(storyClockParts(clock?.minutes, clock?.calendar), clock?.calendar, config);
}

/** A pack's start date (`{ year, month: name, day }`) on Story Director's `calendar`, written on Delta's `config` as storyClockDate writes one, or null. */
export function storyStartDate(start = null, calendar = null, config = null) {
    const name = normalizeMonthKey(String(start?.month ?? ''));
    const monthIndex = Array.isArray(calendar?.months) ? calendar.months.findIndex(month => normalizeMonthKey(month?.name) === name) : -1;
    if (monthIndex < 0 || !Number.isInteger(start?.year) || !Number.isInteger(start?.day)) return null;
    return onOwnCalendar({ year: start.year, monthIndex, day: start.day }, calendar, config);
}

const GREGORIAN_KEYS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

function onOwnCalendar(parts, calendar, config) {
    if (!parts) return null;
    const shared = calendar.months;
    const normalized = normalizeCalendarConfig(config, { requireCurrentDate: false });
    if (!normalized.calendarValid) {
        const gregorian = shared.length === 12 && shared.every((month, at) => Number(month?.days) === GREGORIAN_DAYS[at])
            && (calendar.leapYears === true || (storyClockMode() !== 'unmarked' && shared.every((month, at) => String(month?.name ?? '').trim().toLowerCase() === GREGORIAN_KEYS[at])));
        if (!gregorian) return null;
        return normalizeCalendarDate({ era: '', year: parts.year, month: String(parts.monthIndex + 1).padStart(2, '0'), day: parts.day }, null);
    }
    const own = normalized.config.months;
    const same = own.length === shared.length && own.every((month, at) => normalizeMonthKey(month.name) === normalizeMonthKey(shared[at]?.name) && month.days === Number(shared[at]?.days));
    if (!same) return null;
    const month = own[parts.monthIndex];
    if (!month || parts.day > month.days) return null;
    return normalizeCalendarDate({ era: normalized.config.era, year: parts.year, month: month.name, day: parts.day }, normalized.config);
}

/** The story's date from the clock source on `config` (storyClockDate), or null without one. */
export function hostedStoryDate(config = getActiveCalendarConfig()) {
    let clock = null;
    try { clock = readStoryClock(); } catch { return null; }
    return clock ? storyClockDate(clock, config) : null;
}

/** Today in the story when nothing more grounded is given: the hosted story date, else Delta's manual clock (not while a reply's own clock is pinned). */
export function storyCurrentDate(config = null) {
    return hostedStoryDate(config) || (storyClockMode() === 'pinned' ? null : currentCalendarDate(config));
}
