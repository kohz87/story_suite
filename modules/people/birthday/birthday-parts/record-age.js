// The write-time anchor of an age: called where a reply records it, with that reply's own story date, so a swipe, a Re-read and a rebuild store the
// same birth year. An exact age is anchored by normalizeNpcBirthday; with no age at all, a human-pace person's apparent age ("~34") gives a rough
// year (source 'apparent'). Apparent age itself stays a look of its own.
import { normalizeNpcBirthday } from './normalize.js';
import { normalizeBirthDate } from './date.js';
import { deriveBirthDateFromAge } from './derive.js';
import { activeOrProvided } from './shared-config.js';
import { slowAgeingPeople } from './species.js';

export function anchorRecordedAge(npc = {}, config = undefined, date = null) {
    const calendar = activeOrProvided(config);
    const next = normalizeNpcBirthday(npc, calendar, date);
    const current = normalizeBirthDate(date, calendar);
    const looks = /^~(\d{1,3})$/.exec(String(next.apparentAge ?? '').trim());
    const birth = normalizeBirthDate(next.birthDate, calendar);
    if (!current || !looks || String(next.age ?? '').trim() || !birth || birth.year !== null || slowAgeingPeople(next.species)) return next;
    const from = next.birthDateSource === 'generated' ? { era: '', year: null, month: current.month, day: current.day } : birth;
    const rough = deriveBirthDateFromAge(from, looks[1], current, calendar);
    if (!rough) return next;
    return normalizeNpcBirthday({ ...next, birthDate: rough, birthDatePrecision: 'full', birthDateYearSource: 'apparent' }, calendar, current);
}
