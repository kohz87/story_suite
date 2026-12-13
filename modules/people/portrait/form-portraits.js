// The pictures of a person's named forms that are kept in their dossier: `formPortraits: [{ form, path, type, hash, … } | { form, removed: true }]`, one row a
// form, each picture a file reference as the main portrait is (never image data), so the store holds them and a swipe, a delete and a reload agree.
// `removed` says the reader took the pack's picture away: it is not put back. A picture that could not be written as a file stays image data in
// `state.formPortraitAssets` (appearance/appearance-portrait.js), which is the reader's and is shown first. Pure.

import { APPEARANCE_FORM_LIMIT, formKey } from '../appearance/appearance-text-parts/forms.js';
import { isPortraitFileRecord } from './portrait-file-parts/record.js';

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** The sound rows of `value`, the first of each form: a picture whose path is not its own hash's, and a row without a form, are left out. */
export function formPortraitRows(value) {
    const out = [];
    for (const row of Array.isArray(value) ? value : []) {
        const key = isObject(row) && typeof row.form === 'string' ? formKey(row.form) : '';
        if (!key || out.length >= APPEARANCE_FORM_LIMIT || out.some(other => formKey(other.form) === key)) continue;
        if (row.removed === true) out.push({ form: row.form, removed: true });
        else if (isPortraitFileRecord(row) && !row.dataUrl) out.push(row);
    }
    return out;
}

/** The kept picture of the form `npc` is in now (or of the form named), or null: their own body, a form without a picture, or one not known. */
export function formPortraitOf(npc, form = npc?.currentFormUnknown ? '' : npc?.currentForm) {
    const key = typeof form === 'string' ? formKey(form) : '';
    const row = key && Array.isArray(npc?.formPortraits) ? formPortraitRows(npc.formPortraits).find(item => formKey(item.form) === key) : null;
    return row && !row.removed ? row : null;
}

/** The dossier (a new object) with `picture` (a file reference) as that form's; `{ removed: true }` marks it taken away, null leaves no row. */
export function withFormPortrait(npc, form, picture) {
    const { formPortraits, ...rest } = npc;
    const others = formPortraitRows(formPortraits).filter(row => formKey(row.form) !== formKey(form));
    const rows = picture ? formPortraitRows([{ ...picture, form: String(form) }, ...others]) : others;
    return rows.length ? { ...rest, formPortraits: rows } : rest;
}

/** Every form's picture of `npc`, by the form's name: the dossier's files, and over them the reader's kept as image data (`assets`: the person's `state.formPortraitAssets`). */
export function formPortraitsByName(npc, assets = {}) {
    const held = Object.values(isObject(assets) ? assets : {}).filter(picture => picture?.dataUrl && typeof picture.form === 'string');
    const keys = new Set(held.map(picture => formKey(picture.form)));
    const files = formPortraitRows(npc?.formPortraits).filter(row => !row.removed && !keys.has(formKey(row.form)));
    return Object.fromEntries([...files, ...held].map(picture => [picture.form, { ...picture }]));
}
