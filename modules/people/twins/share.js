// The one birthday (day, month and year) named twins hold. A date counted from an age the story states or shows, a pack's and a stated birthday are
// never moved. Only a made-up date with no year, held by a twin with no age and no apparent age, gives way: that twin takes the other's whole date
// (with two of those, the one stored first gives it). No age is written: it follows from the date.
import { calendarFingerprint, getActiveCalendarConfig } from '../calendar/calendar.js';
import { normalizeBirthDate, normalizeNpcBirthday } from '../birthday/birthday.js';
import { namedTwins } from './pairs.js';

const BIRTH_FIELDS = ['birthDate', 'birthDateSource', 'birthDatePrecision', 'birthDateYearSource', 'birthDateCalendarFingerprint', 'birthDateReason', 'birthDateSourceMessageId', 'birthDateDisplay', 'calendarAge'];
const exactAge = record => /^\d{1,3}$/.test(String(record.age ?? '').trim());
const monthDay = date => `${String(date.month).toLowerCase()}|${date.day}`;
const sameDate = (a, b) => monthDay(a) === monthDay(b) && a.year === b.year && String(a.era ?? '') === String(b.era ?? '');
const blank = value => !String(value ?? '').trim();

// May this twin's date give way? Any age text counts, a number or not ("teen"), and so does any year.
const free = (record, stored) => record.birthDateSource === 'generated' && stored.birthDate.year === null && blank(record.age) && blank(record.apparentAge);

// The records that change, each with the other's date. `first` is stored before `second`; `stored` holds both as they were before this reply's date.
function sharePair(first, second, stored, today, config) {
    const [firstFree, secondFree] = [free(first, stored[0]), free(second, stored[1])];
    if (!firstFree && !secondFree) return [];
    const [taker, giver, held] = secondFree ? [second, first, stored[0]] : [first, second, stored[1]];
    // An exact age still without its year: the age step will count one (and may move the day), so wait for it. With no story date, a dated exact age waits too.
    if (exactAge(giver) && (held.birthDate.year === null || !today)) return [];
    if (sameDate(taker.birthDate, giver.birthDate) || (taker.manualProfileFields ?? []).includes('birthDate')) return [];
    return [[taker, normalizeNpcBirthday({
        ...taker,
        birthDate: { ...giver.birthDate },
        birthDatePrecision: giver.birthDate.year === null ? 'month-day' : 'full',
        birthDateYearSource: giver.birthDate.year === null ? '' : giver.birthDateYearSource,
        birthDateCalendarFingerprint: giver.birthDateCalendarFingerprint || calendarFingerprint(config),
    }, config, today)]];
}

/**
 * `records`: the people held, in stored order. `today`: this reply's own story date, or null (the caller pins the clock to it).
 * → `{ [id]: { birth fields } }` for the records whose birthday changes. Pure; running it again on its result changes nothing.
 */
export function twinBirthdays(records = [], { today = null, config = getActiveCalendarConfig() } = {}) {
    const out = {};
    for (const pair of namedTwins(records)) {
        const [first, second] = pair.map(at => normalizeNpcBirthday(records[at], config, today));
        const stored = pair.map(at => ({ birthDate: normalizeBirthDate(records[at].birthDate, config) ?? { year: null } }));
        if (!normalizeBirthDate(first.birthDate, config) || !normalizeBirthDate(second.birthDate, config)) continue;
        for (const [record, next] of sharePair(first, second, stored, today, config)) {
            // (a rough year the species rule drops again leaves nothing to write)
            if (next.id && next.birthDate && !sameDate(next.birthDate, record.birthDate)) out[next.id] = Object.fromEntries(BIRTH_FIELDS.filter(field => next[field] !== undefined).map(field => [field, next[field]]));
        }
    }
    return out;
}
