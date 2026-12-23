// An animal's age, kept so that it grows with the story: the birth date counted back from the story's date when it was told, in the story's own
// calendar (as the reader's age is, you-parts/age.js), and worked out when shown. While the story has no date it is kept as the months told, and
// stays so until it is told again on a dated day. A row holds it as `age: [{ year, month, day, about? }]` or `[{ months, about? }]` (a list of
// one, so that a reply always writes it whole). A cart, wagon or boat has none.

import { makeCalendar } from '../../time/calendar.js';
import { storyDate } from '../you-parts/age.js';
import { mountKind } from '../../inventory/mount-name.js';
import { ageText, parseAge } from './age-words.js';

const CARTS = /(?<!\p{L})(?:(?:hand)?carts?|barrows?|wheelbarrows?|sledges?|sleds?|sleighs?|carriages?|coach(?:es)?|chariots?|wagons?|boats?|barges?|ships?|rafts?|canoes?|skiffs?)(?!\p{L})(?![ -]?(?:horse|pony|mule|donkey|ox|dog|hound)s?(?!\p{L}))/iu;

/** Whether a row is a cart, a wagon, a boat …: by its kind, else by what its name says. */
export const isCart = row => CARTS.test(row.kind ? String(row.kind) : mountKind(row.name) ?? '');

/** The story's today, `{ date, perYear, lastDay(year, month) }` (`date` null while the story has none; `perYear`: the months in its year). */
export function ageClock(query) {
    try {
        const calendar = makeCalendar(query('director.calendar', {}));
        return { date: storyDate(query), perYear: calendar.config.months.length, lastDay: (year, month) => calendar.daysInMonth(year, month - 1) };
    } catch {
        return { date: null, perYear: 12, lastDay: () => 28 };
    }
}

// How many whole months old it is today, or null: before its birth, or a birth date while the story has no date.
function monthsOf(kept, { date, perYear }) {
    if (!kept) return null;
    if (Number.isSafeInteger(kept.months)) return kept.months;
    if (!date) return null;
    const months = (date.year - kept.year) * perYear + date.month - kept.month - (date.day < kept.day ? 1 : 0);
    return months >= 0 ? months : null;
}

/** The age a row shows today ("4 years", "19 months"), or '' for none. */
export function ageShown(row, clock) {
    const kept = row?.age?.[0];
    const months = kept && !isCart(row) ? monthsOf(kept, clock) : null;
    return months === null ? '' : ageText(months, clock.perYear, kept.about === true);
}

/**
 * The `age` a row keeps once `text` is told of it: the one it has when that is the age it is today (so a horse told "4 years" at every stop still turns
 * five), else a new one; null when the text is no age.
 */
export function ageTold(text, held, clock) {
    const told = parseAge(text);
    if (!told) return null;
    const { date, perYear, lastDay } = clock;
    const months = Math.round(told.years * perYear) + told.months;
    const kept = held?.[0];
    const now = monthsOf(kept, clock);
    const wholeYears = told.months === 0 && told.years > 0 && Number.isInteger(told.years);
    const same = now !== null && (now === months || (wholeYears && Math.floor(now / perYear) === told.years));
    if (same && (kept.months === undefined || !date)) {
        if (kept.about !== true || told.about) return held;
        const { about: _, ...exact } = kept;
        return [exact];
    }
    const about = told.about ? { about: true } : {};
    if (!date) return [{ months, ...about }];
    const at = date.year * perYear + date.month - 1 - months;
    const year = Math.floor(at / perYear);
    const month = at - year * perYear + 1;
    return [{ year, month, day: Math.min(date.day, lastDay(year, month)), ...about }];
}
