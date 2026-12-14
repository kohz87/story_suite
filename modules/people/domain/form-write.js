// The `form` field of `people.fields` (a `~ npc Name | form: …` line, rule mark npcForm; owner, 4 Dec): a name puts the person in that form, adding it
// (or, with a look, giving the form of the same name that look); '' takes them back to their own body. Their own Look and Wears are never touched here.
// Body: a new form is 'own' (a different body described in full: a dragon) unless its name names a part on their own body (a tail, wings, horns,
// claws, ears, eyes), then 'same' (only that change). A form already stored keeps its body.
import { APPEARANCE_FORM_LIMIT, APPEARANCE_MODEL_VERSION, formKey } from '../appearance/appearance-text.js';
import { carryAgeToForms } from '../appearance/appearance-physical-parts/age-carry.js';
import { normalizeAppearanceModel } from '../appearance/appearance-model.js';

// (the name's last word only: "Fox tail", "Cat ears", "Wings"; a "Winged Serpent" or "Horned Wolf" is a whole other body)
const PART = /(?:^|[^\p{L}\p{N}])(?:tails?|wings?|horns?|claws?|ears?|eyes?)$/iu;

/** 'same' for a form whose name ends in a part on the person's own body (Fox tail, Wings), else 'own'. */
export const formBodyOf = name => (PART.test(String(name ?? '').trim()) ? 'same' : 'own');

/** Writes the form `name` (with `look`, its look now) as the one `record` is in, or with `name` '' their own body. `keep(held, said)`: the look a stored form takes (people.fields, rule mark keepsBody). */
export function writeForm(record, name, look, keep = (held, said) => said) {
    if (!name) {
        delete record.currentForm;
        delete record.currentFormUnknown;
        return;
    }
    // (a dossier with forms written before the model's version 2, a pack dossier from before packForms: stored as it reads first, so a new form is
    // never padded with their own Look, and a body-less everyday form is already folded as the line's reading saw it)
    if (Array.isArray(record.appearanceForms) && record.appearanceForms.length && !(Number(record.appearanceModelVersion) >= APPEARANCE_MODEL_VERSION)) {
        Object.assign(record, normalizeAppearanceModel(record, { locked: true }));
    }
    const forms = Array.isArray(record.appearanceForms) ? record.appearanceForms : [];
    const at = forms.findIndex(form => formKey(form?.name) === formKey(name));
    if (look && at >= 0) {
        const held = forms[at];
        const next = forms.map((form, index) => (index === at ? { ...form, appearance: held.body === 'same' ? look : keep(held.appearance, look) } : form));
        // (a stated age moves to their other forms as a look line's does; a form on their own body is only its change)
        record.appearanceForms = held.body === 'same' ? next : carryAgeToForms(next, held.name, held.appearance, look);
    } else if (look) {
        if (forms.length >= APPEARANCE_FORM_LIMIT) return;
        // (a first form on a dossier with no model version would be read as a version-1 form and padded with the Look)
        if (!forms.length && !(Number(record.appearanceModelVersion) >= APPEARANCE_MODEL_VERSION)) record.appearanceModelVersion = APPEARANCE_MODEL_VERSION;
        record.appearanceForms = [...forms, { name, appearance: look, body: formBodyOf(name) }];
    } else if (at < 0) return;
    record.currentForm = at >= 0 ? forms[at].name : name;
    delete record.currentFormUnknown;
}
