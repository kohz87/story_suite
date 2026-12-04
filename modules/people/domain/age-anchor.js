// A `~ npc` line's age or birthday, anchored on that reply's own story date as it is written (people.fields), so a rebuild stores what the live reply
// stored: an exact age gets its birth year (replacing a counted or a rough one), and a birthday the story states replaces a generated one.
import { applyNpcBirthdayUpdate, anchorRecordedAge, normalizeBirthDate, reanchorDerivedBirthYearFromAge } from '../birthday/birthday.js';
import { withStoryDateMemo } from '../calendar/calendar.js';
import { castAgeDates, replyClock } from '../dossier/cast-dossier-parts/age-dates.js';

const BIRTH_FIELDS = ['birthDate', 'birthDateSource', 'birthDatePrecision', 'birthDateYearSource', 'birthDateCalendarFingerprint', 'birthDateReason', 'birthDateSourceMessageId', 'birthDateDisplay', 'calendarAge'];

/** `record` (a draft) just given the fields `names`; `ask(name, args)` answers this reply's own queries. Nothing here dates by the head's clock. */
export function anchorLineAge(record, names, ask) {
    withStoryDateMemo(() => anchorOnReplyDate(record, names, ask), replyClock(ask));
}

function anchorOnReplyDate(record, names, ask) {
    const told = names.includes('birthday') ? normalizeBirthDate(record.birthday) : null;
    const aged = names.includes('age') && /^\d{1,3}$/.test(String(record.age ?? '').trim());
    if (!told && !aged) return;
    // (a stored date NPC State's calendar cannot read is left as it is, never replaced by a generated one; a birthday told now replaces it)
    const stored = record.birthDate ?? record.birthday;
    if (!told && stored && !normalizeBirthDate(stored)) return;
    const { today } = castAgeDates(ask);
    // A year counted from an earlier age, or a rough one from a look, gives way to the age the line states.
    const counted = aged ? ['derived', 'apparent'].find(source => source === record.birthDateYearSource) : undefined;
    if (!today && !told && !counted) return;
    const from = JSON.parse(JSON.stringify(record));
    if (told) delete from.birthday;
    // With a new birthday, a rough year or no date, the old year goes and the age sets it again. Otherwise a counted year keeps its counting day.
    if (counted && (told || counted === 'apparent' || !today)) Object.assign(from, { birthDate: { ...from.birthDate, year: null }, birthDatePrecision: 'month-day', birthDateYearSource: '' });
    // A stated birthday is established as a scan's is: it replaces a generated (or pack) one.
    const dated = told ? applyNpcBirthdayUpdate(from, { birthDate: told, birthDateState: 'establish' }, { referenceDate: today }) : from;
    const anchored = dated.birthDateYearSource === 'derived' && counted && !told
        ? reanchorDerivedBirthYearFromAge(dated, undefined, today)
        : anchorRecordedAge(dated, undefined, today);
    if (told) delete record.birthday;
    for (const field of BIRTH_FIELDS) if (anchored[field] !== undefined) record[field] = anchored[field];
}
