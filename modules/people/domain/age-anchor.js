// A `~ npc` line's age or birthday, anchored on that reply's own story date as it is written (people.fields), so a rebuild stores what the live reply
// stored: an exact age gets its birth year, and a birthday the story states replaces a generated one.
import { applyNpcBirthdayUpdate, anchorRecordedAge, normalizeBirthDate } from '../birthday/birthday.js';
import { castAgeDates } from '../dossier/cast-dossier-parts/age-dates.js';

const BIRTH_FIELDS = ['birthDate', 'birthDateSource', 'birthDatePrecision', 'birthDateYearSource', 'birthDateCalendarFingerprint', 'birthDateReason', 'birthDateSourceMessageId', 'birthDateDisplay', 'calendarAge'];

/** `record` (a draft) just given the fields `names`; `ask(name, args)` answers this reply's own queries. */
export function anchorLineAge(record, names, ask) {
    const told = names.includes('birthday') ? normalizeBirthDate(record.birthday) : null;
    if (!told && !(names.includes('age') && /^\d{1,3}$/.test(String(record.age ?? '').trim()))) return;
    // (a date the story wrote that NPC State's calendar cannot read is left as it is, never replaced by a generated one)
    const stored = record.birthDate ?? (told ? null : record.birthday);
    if (stored && !normalizeBirthDate(stored)) return;
    const { today } = castAgeDates(ask);
    if (!today && !told) return;
    const from = JSON.parse(JSON.stringify(record));
    if (told) delete from.birthday;
    // A stated birthday is established as a scan's is: it replaces a generated (or pack) one.
    const dated = told ? applyNpcBirthdayUpdate(from, { birthDate: told, birthDateState: 'establish' }, { referenceDate: today }) : from;
    const anchored = anchorRecordedAge(dated, undefined, today);
    if (told) delete record.birthday;
    for (const field of BIRTH_FIELDS) if (anchored[field] !== undefined) record[field] = anchored[field];
}
