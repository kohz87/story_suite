// Changing the pictures of a person's forms kept in their dossier (./form-portraits.js), and whether there is room for one more: a person has at most eight
// pictures, files and image data together, and a picture that is there is never pushed out by a new one. "Removed" marks do not count. Pure.

import { APPEARANCE_FORM_LIMIT, formKey } from '../appearance/appearance-text-parts/forms.js';
import { formPortraitRows, formPortraitsByName } from './form-portraits.js';

/** Whether `npc` may have a picture of `form`: that form has one already, or they have fewer than eight (`held`: their `state.formPortraitAssets`). */
export function formPortraitRoom(npc, form, held = {}) {
    const keys = Object.keys(formPortraitsByName(npc, held)).map(formKey);
    return keys.length < APPEARANCE_FORM_LIMIT || keys.includes(formKey(form));
}

/**
 * The dossier (a new object) with `picture` (a file reference) as that form's; `{ removed: true }` marks it taken away, null leaves no row.
 * A picture there is no room for is not added: the dossier itself comes back.
 */
export function withFormPortrait(npc, form, picture, held = {}) {
    if (picture && !picture.removed && !formPortraitRoom(npc, form, held)) return npc;
    const { formPortraits, ...rest } = npc;
    const others = formPortraitRows(formPortraits).filter(row => formKey(row.form) !== formKey(form));
    const rows = picture ? formPortraitRows([{ ...picture, form: String(form) }, ...others]) : others;
    return rows.length ? { ...rest, formPortraits: rows } : rest;
}
