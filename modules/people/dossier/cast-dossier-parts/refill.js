// Filling a pack person's dossier that replay remade without its profile (domain/dossier-holder.js): which dossier that is, and what the pack's record may
// give it. Only a field that is empty now and was never written is taken, so nothing a later reply or the reader wrote or cleared changes. Pure.
import { isObject } from './shared-text.js';

// The profile a first meeting takes from the entry (applyCastEntry), field by field.
const PROFILE = Object.freeze(['role', 'species', 'gender', 'age', 'apparentAge', 'homeBase', 'status', 'level', 'abilities', 'keepsakes', 'keyRelationships',
    'overallAppearance', 'appearance', 'appearanceForms', 'speech', 'personality', 'background', 'behaviorProfile', 'mannerisms', 'relationshipSummary', 'goal',
    'customFields', 'location', 'meterSetup', 'secrets']);
const BIRTH = Object.freeze(['birthDate', 'birthDateSource', 'birthDateReason', 'birthDatePrecision', 'birthDateYearSource', 'birthDateCalendarFingerprint', 'birthDateDisplay']);
// The reader's lock on these covers the whole look.
const LOOK = new Set(['overallAppearance', 'appearance', 'appearanceForms']);

const isEmpty = value => value === undefined || value === null || value === '' || (Array.isArray(value) ? !value.length : isObject(value) && !Object.keys(value).length);
const sameWords = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
// A change stamp (../../domain/change-stamp.js; on a waiting person, a clear of an empty field is stamped too) says the story or the reader wrote the field,
// cleared included. A birthday the story gave stands for the birth date.
const written = (record, field) => Object.hasOwn(record.fieldChangeMessages ?? {}, field);
const bornWritten = record => written(record, 'birthDate') || !isEmpty(record.birthday);

/** Whether replay remade this dossier from the cast and nothing has filled it since: its `castFrom` says only who it is (every other maker writes `met`). */
export const isRemadeCast = npc => isObject(npc?.castFrom) && Boolean(npc.castFrom.key) && npc.castFrom.met === undefined;

/**
 * What the record `packed` (a first meeting's, from the entry) gives the remade dossier `record`: { field: value } for the fields empty in it, never written
 * and not locked by the reader, with `castFrom` completed (its `first` words only for the fields taken here, as linkToCast keeps them).
 */
export function refillFields(record, packed) {
    const locked = new Set(Array.isArray(record.manualProfileFields) ? record.manualProfileFields : []);
    const open = field => isEmpty(record[field]) && !written(record, field) && !locked.has(field) && !(LOOK.has(field) && locked.has('appearance'));
    const out = {};
    for (const field of PROFILE) if (open(field) && !isEmpty(packed[field])) out[field] = packed[field];
    // (the forms go with the look version they were made in: without it, a dossier with none reads them as version 1 and pads them with the look)
    if (out.appearanceForms && packed.appearanceModelVersion !== undefined) out.appearanceModelVersion = packed.appearanceModelVersion;
    // A first meeting's `appearance` is the look and the clothing together: beside a look written since, only the pack's clothing is taken.
    if (out.appearance && !out.overallAppearance && packed.overallAppearance) {
        const wears = packed.castFrom.first?.appearance;
        if (wears) out.appearance = wears;
        else delete out.appearance;
    }
    if (isEmpty(record.birthDate) && !bornWritten(record) && !locked.has('birthDate') && packed.birthDate) for (const field of BIRTH) if (packed[field] !== undefined) out[field] = packed[field];
    const first = Object.fromEntries(Object.entries(packed.castFrom.first ?? {}).filter(([field]) => Object.hasOwn(out, field)));
    out.castFrom = { ...packed.castFrom, ...record.castFrom, goal: packed.castFrom.goal, routine: packed.castFrom.routine, met: packed.castFrom.met, first };
    return structuredClone(out);
}

/** Whether `fields` (refillFields' answer, as people.fill receives it) still only fills what is empty and unwritten in `record`. */
export function fillsOnlyEmpty(record, fields) {
    return Object.entries(fields).every(([field, value]) => {
        if (field === 'castFrom') return isRemadeCast(record) && ['key', 'pack', 'id'].every(part => sameWords(value?.[part], record.castFrom[part]));
        if (field === 'appearanceModelVersion') return Object.hasOwn(fields, 'appearanceForms') && isEmpty(record.appearanceForms) && !written(record, 'appearanceForms');
        if (field === 'relationship') return Object.entries(value ?? {}).every(([axis, number]) => !record.relationship?.[axis] || record.relationship[axis] === number);
        return (PROFILE.includes(field) && isEmpty(record[field]) && !written(record, field)) || (BIRTH.includes(field) && isEmpty(record.birthDate) && !bornWritten(record));
    });
}
