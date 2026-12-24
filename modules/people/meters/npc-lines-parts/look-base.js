// Where a `~ npc X | look: …` line goes under the rule mark `lookBase` (owner, 3 Dec: looks in the pack's structure). For a person in no form, or in a form
// on their own body ('same': a tail), the line is their Look and Wears: its body words become the Look and the rest what they wear, through the same
// split as `lookWhole` (the form's own words, written in it, stay the form's); a person in a different body's form ('own': a dragon) has the line as that
// form's look (`formLook`, as `lookForm`). A form named for their everyday self in an old dossier is no form (appearance-model-parts/everyday.js), so its
// current mark is cleared. An unknown or never-described current form keeps the line as the look, as before.
import { withSplitLook } from '../../appearance/appearance-fill.js';
import { normalizeAppearanceModel } from '../../appearance/appearance-model.js';
import { formKey, stripOverallPrefix } from '../../appearance/appearance-text.js';
import { CHANGEABLE_PRESENTATION } from '../../appearance/appearance-physical.js';
import { keepBody, splitBody } from '../../appearance/keep-body.js';

// The words that start what someone wears inside one clause of a look line.
export const WEAR_CUT = /\s+(tucked (?:inside|into)|dressed in|clad in|garbed in|wrapped in|wearing)\s+/gi;
// (the same words anywhere, the line's start too, for lookBodyless: a line that wears something is never taken whole as the Look)
const WEARS = /(?:^|\s)(?:tucked (?:inside|into)|dressed in|clad in|garbed in|wrapped in|wearing)\s/i;

// (a raw current form the read folds away, "Human", is cleared so the Look and Wears written here are what shows)
const withCleared = (fields, model, dossier) => (!model.currentForm && String(dossier?.currentForm ?? '').trim() ? { ...fields, currentForm: null } : fields);

/** The fields a look line `text` writes for `dossier` under lookBase: { overallAppearance, appearance, currentForm? } or { formLook }, or null (as before). */
export function baseLookFields(text, dossier, rules = [], { aged = false } = {}) {
    const model = normalizeAppearanceModel(dossier ?? {});
    const form = model.currentForm ? model.appearanceForms.find(item => formKey(item.name) === formKey(model.currentForm)) : null;
    if (form?.body === 'own') return { formLook: text };
    if (model.currentFormUnknown || (model.currentForm && !form)) return null;
    const cut = rules.includes('lookWear') ? text.replace(WEAR_CUT, '; $1 ') : text;
    const look = form ? stripOverallPrefix(cut, form.appearance) || cut : cut;
    const split = withSplitLook({ ...dossier, appearanceForms: [], currentForm: '', currentFormUnknown: false, overallAppearance: '', appearance: look });
    // (rule mark `lookBodyless`; owner, 7 Dec: a thunderbird's "Waist-high violet thunderbird with a six-foot wingspan" names no trait the split knows and
    // nothing worn, so it went to Wears and blanked the Look) a line the split gives no body (none it knows, or a person it never splits: a pack cast's
    // first words, the dead) and with no clothing, gear or condition word is their Look.
    // (a line lookWear cut at a wear word, "wrapped in a blanket", wears something: it splits as before)
    const bodyless = rules.includes('lookBodyless') && !WEARS.test(text) && !split.overallAppearance && !CHANGEABLE_PRESENTATION.test(look);
    // (rule mark `keepsBody`, ../../appearance/keep-body.js: the Look keeps the body this line does not restate; someone met by `+ npc` has it in the
    // one look field, the Look blank. A Look that stays as it is is not written again: a pack person's own words keep their full length)
    const held = model.overallAppearance || (form ? '' : splitBody(model.appearance).body);
    const kept = rules.includes('keepsBody') ? keepBody(held, look, { aged, own: Boolean(model.overallAppearance), yearsOld: rules.includes('yearsOld'), ages: rules.includes('bodyKept') ? [dossier?.age, dossier?.apparentAge] : null }) : null;
    if (kept) return withCleared({ ...(kept.body === model.overallAppearance || !kept.changed && model.overallAppearance ? {} : { overallAppearance: kept.body }), appearance: kept.rest || kept.body }, model, dossier);
    const fields = bodyless ? { overallAppearance: look, appearance: look } : { overallAppearance: split.overallAppearance || '', appearance: split.appearance };
    return withCleared(fields, model, dossier);
}
