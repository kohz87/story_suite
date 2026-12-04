// A pack person's age counted from the world's start: the entry's age (and apparent age) is as of that day, so the birth year is anchored there and
// the dossier made at a later meeting holds the age they have by then.
import { anchorRecordedAge } from '../../birthday/birthday.js';
import { normalizeAgeFields } from '../../core/core-identity-parts/age-fields.js';
import { deriveAgeFromBirthDate, getActiveCalendarConfig } from '../../calendar/calendar.js';

/**
 * `npc` (a dossier just filled from a pack entry) with its birth year counted from `worldStart`, or from `today` when no start is known (a prologue
 * chat, whose today is before the start, still counts from the start); its exact age is the age on `today`, left as written when that is before
 * the birth. Unchanged without either date.
 */
export function anchorCastAge(npc, { worldStart = null, today = null } = {}) {
    const config = getActiveCalendarConfig();
    const from = worldStart || today;
    if (!from) return npc;
    // (the entry's words, read as the stored record will read them: "mid-30s" is a look, "18 years old" an age)
    const anchored = anchorRecordedAge({ ...npc, ...normalizeAgeFields(npc) }, config, from, { keepDay: true });
    const age = anchored.birthDateYearSource === 'apparent' || !today ? null : deriveAgeFromBirthDate(anchored.birthDate, today, config);
    const next = { ...npc };
    for (const field of ['birthDate', 'birthDateSource', 'birthDatePrecision', 'birthDateYearSource', 'birthDateCalendarFingerprint', 'birthDateDisplay']) next[field] = anchored[field];
    next.birthDateReason = anchored.birthDateReason ?? '';
    if (Number.isInteger(age) && age >= 0 && /^\d{1,3}$/.test(anchored.age)) next.age = String(age);
    return next;
}
