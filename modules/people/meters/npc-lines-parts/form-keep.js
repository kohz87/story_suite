// What a `form:` label keeps of the person's own body (rule mark keepsBody; owner, 12 Dec: two hatchlings lost their dragon look on taking a human
// shape). A person met by `+ npc` has their whole look in the one look field (`appearance`) with the Look blank, and in a different body's form NPC State
// keeps the look shown now in that field. So before such a form their own body goes to the Look, and after it the form's look is not left as their Wears.
import { normalizeAppearanceModel } from '../../appearance/appearance-model.js';
import { appearanceText, formKey } from '../../appearance/appearance-text.js';
import { formBodyOf } from '../../domain/form-write.js';
import { splitBody } from '../../appearance/keep-body.js';

/** The fields written beside `set.form` (the form taken, '' their own body): { overallAppearance }, { appearance: null } or {}. */
export function formKeepFields(set, dossier) {
    if (set.form === undefined || !dossier) return {};
    const model = normalizeAppearanceModel(dossier);
    const formOf = name => model.appearanceForms.find(form => formKey(form.name) === formKey(name));
    const other = name => Boolean(name) && (formOf(name)?.body ?? formBodyOf(name)) === 'own';
    if (other(set.form)) {
        if (model.currentForm || model.currentFormUnknown || model.overallAppearance || !model.appearance) return {};
        const own = splitBody(model.appearance);
        if (!own.body) return {};
        // (their clothes stay as their Wears, the body words not said twice)
        return { overallAppearance: own.body, ...(own.rest && set.appearance === undefined ? { appearance: own.rest } : {}) };
    }
    // (with no Look of their own the form's look is all there is: it stays)
    const left = model.currentForm ? formOf(model.currentForm) : null;
    const stale = left?.body === 'own' && model.overallAppearance && set.appearance === undefined && formKey(model.appearance) === formKey(appearanceText(left.appearance));
    return stale ? { appearance: null } : {};
}
