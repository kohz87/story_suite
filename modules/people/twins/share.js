// The one birthday (day, month and year) named twins hold. A pack or stated date beats a made-up one, else the one stored first; a year from only a
// look gives way. No age is written: it follows from the date. A share that would change an age the story gave a twin changes nothing.
import { calendarFingerprint, deriveAgeFromBirthDate, getActiveCalendarConfig } from '../calendar/calendar.js';
import { deriveBirthDateFromAge, deterministicBirthday, normalizeBirthDate, normalizeNpcBirthday } from '../birthday/birthday.js';
import { namedTwins } from './pairs.js';

const BIRTH_FIELDS = ['birthDate', 'birthDateSource', 'birthDatePrecision', 'birthDateYearSource', 'birthDateCalendarFingerprint', 'birthDateReason', 'birthDateSourceMessageId', 'birthDateDisplay', 'calendarAge'];
const exactAge = record => (/^\d{1,3}$/.test(String(record.age ?? '').trim()) ? Number(record.age) : null);
const monthDay = date => `${String(date.month).toLowerCase()}|${date.day}`;
const sameDate = (a, b) => monthDay(a) === monthDay(b) && a.year === b.year && String(a.era ?? '') === String(b.era ?? '');
// A year that stands for something: a stated one or one counted from an exact age. A rough year from a look does not.
const firmYear = record => record.birthDate.year !== null && record.birthDateYearSource !== 'apparent';
const stated = record => record.birthDateSource === 'established';
const lookOnly = record => record.birthDate.year !== null && !firmYear(record);
// A year counted from an exact age. The normal age step puts it on the latest date that age allows, so a later one would contradict the age.
const counted = record => record.birthDate.year !== null && record.birthDateYearSource === 'derived';
const notLater = (date, than, config) => deriveAgeFromBirthDate(date, than, config) !== null;
// A counted year on the person's own made-up day: how an age as of the world's start is kept (a pack's). That day is not the day the age was given,
// so nothing says how far the date may move.
const keptDay = (record, config) => counted(record) && record.birthDateSource === 'generated' && monthDay(record.birthDate) === monthDay(deterministicBirthday(record.id, config) ?? {});
// Two birth dates less than a year apart (so one age counted on one day can belong to both).
const withinAYear = (a, b, config) => deriveAgeFromBirthDate(a, b, config) === 0 || deriveAgeFromBirthDate(b, a, config) === 0;

// The date both would hold and where its year comes from, or null when nothing is to change. `first` is stored before `second`.
function sharedDate(first, second, config) {
    if (stated(first) && stated(second)) {
        const [a, b] = [first.birthDate, second.birthDate];
        if (monthDay(a) !== monthDay(b) || (a.year !== null && b.year !== null && !sameDate(a, b))) return null;
    }
    // Two counted years with no stated day between them: the earlier date.
    const secondEarlier = () => counted(first) && counted(second) && !notLater(first.birthDate, second.birthDate, config);
    const swap = stated(second) !== stated(first) ? stated(second) : (lookOnly(first) && !lookOnly(second)) || (!stated(first) && secondEarlier());
    const [lead, other] = swap ? [second, first] : [first, second];
    const from = [lead, other].find(firmYear) ?? [lead, other].find(record => record.birthDate.year !== null) ?? lead;
    let date = { ...lead.birthDate };
    if (from.birthDate.year !== null && from !== lead) {
        // The other's year on the lead's month and day: the last such day on or before their own date.
        date = deriveBirthDateFromAge({ ...lead.birthDate, year: null }, '0', from.birthDate, config);
        if (!date) return null;
    }
    return { lead, date, yearSource: date.year === null ? '' : from.birthDateYearSource };
}

// May `record` take `date` without an age the story gave them changing, on this reply's date (`today`, or null) or ever by a year or more?
// A counted year never moves later; a kept day moves only to another kept day. With no date, a dated exact age waits for one.
function keepsAge(record, date, other, today, config) {
    const age = exactAge(record);
    if (firmYear(record) && !(date.year !== null && withinAYear(record.birthDate, date, config))) return false;
    if (counted(record) && !notLater(date, record.birthDate, config)) return false;
    if (keptDay(record, config) && !(keptDay(other, config) && sameDate(date, other.birthDate))) return false;
    if (age === null || date.year === null) return true;
    if (today) return deriveAgeFromBirthDate(date, today, config) === age;
    return record.birthDate.year === null && exactAge(other) === age;
}

// The two records with the shared date, only those that change.
function sharePair(first, second, today, config) {
    const shared = sharedDate(first, second, config);
    if (!shared) return [];
    const ages = [exactAge(first), exactAge(second)];
    if (ages[0] !== null && ages[1] !== null && ages[0] !== ages[1]) return [];
    const changed = [first, second].filter(record => !sameDate(record.birthDate, shared.date));
    if (changed.some(record => (record.manualProfileFields ?? []).includes('birthDate') || !keepsAge(record, shared.date, record === first ? second : first, today, config))) return [];
    return changed.map(record => [record, normalizeNpcBirthday({
        ...record,
        birthDate: shared.date,
        birthDatePrecision: shared.date.year === null ? 'month-day' : 'full',
        birthDateYearSource: shared.yearSource,
        birthDateCalendarFingerprint: shared.lead.birthDateCalendarFingerprint || calendarFingerprint(config),
    }, config, today)]);
}

/**
 * `records`: the people held, in stored order. `today`: this reply's own story date, or null (the caller pins the clock to it).
 * → `{ [id]: { birth fields } }` for the records whose birthday changes. Pure; running it again on its result changes nothing.
 */
export function twinBirthdays(records = [], { today = null, config = getActiveCalendarConfig() } = {}) {
    const out = {};
    for (const pair of namedTwins(records)) {
        const [first, second] = pair.map(at => normalizeNpcBirthday(records[at], config, today));
        if (!normalizeBirthDate(first.birthDate, config) || !normalizeBirthDate(second.birthDate, config)) continue;
        for (const [record, next] of sharePair(first, second, today, config)) {
            // (a rough year the species rule drops again leaves nothing to write)
            if (next.id && next.birthDate && !sameDate(next.birthDate, record.birthDate)) out[next.id] = Object.fromEntries(BIRTH_FIELDS.filter(field => next[field] !== undefined).map(field => [field, next[field]]));
        }
    }
    return out;
}
