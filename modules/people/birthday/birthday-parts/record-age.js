// The write-time anchor of an age: called where a reply records it, with that reply's own story date, so a swipe, a Re-read and a rebuild store the
// same birth year. An exact age is anchored by normalizeNpcBirthday; with no age at all, a human-pace person's apparent age ("~34") gives a rough
// year (source 'apparent'). Apparent age itself stays a look of its own.
import { countingDay, normalizeNpcBirthday } from './normalize.js';
import { normalizeBirthDate } from './date.js';
import { deriveBirthDateFromAge } from './derive.js';
import { activeOrProvided } from './shared-config.js';
import { slowAgeingPeople } from './species.js';

/** `keepDay`: the person's month and day stand and only the year is counted (a pack age is as of a day that is not their birthday's). */
export function anchorRecordedAge(npc = {}, config = undefined, date = null, { keepDay = false } = {}) {
    const calendar = activeOrProvided(config);
    const next = normalizeNpcBirthday(npc, calendar, date);
    const current = normalizeBirthDate(date, calendar);
    const birth = current ? normalizeBirthDate(next.birthDate, calendar) : null;
    if (!birth) return next;
    const exact = /^\d{1,3}$/.test(String(next.age ?? '').trim()) ? String(next.age).trim() : null;
    // An exact age that had no year until now: with only a made-up birthday, its years count from this day.
    const fresh = exact !== null && next.birthDateSource === 'generated' && next.birthDateYearSource === 'derived' && !normalizeBirthDate(npc.birthDate, calendar)?.year;
    const looks = /^~(\d{1,3})$/.exec(String(next.apparentAge ?? '').trim());
    const rough = !String(next.age ?? '').trim() && looks && birth.year === null && !slowAgeingPeople(next.species);
    if (!fresh && !rough) return next;
    const counted = deriveBirthDateFromAge(keepDay ? { ...birth, year: null } : countingDay(next, birth, current), fresh ? exact : looks[1], current, calendar);
    if (!counted) return next;
    return normalizeNpcBirthday({ ...next, birthDate: counted, birthDatePrecision: 'full', birthDateYearSource: fresh ? 'derived' : 'apparent' }, calendar, current);
}
