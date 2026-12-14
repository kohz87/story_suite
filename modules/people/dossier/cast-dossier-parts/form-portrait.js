// Whether and how a cast dossier is given the pack's picture of one of their forms (`forms[n].portrait`), as ./portrait.js does for the person's own.

import { formKey } from '../../appearance/appearance-text-parts/forms.js';
import { formPortraitRoom, withFormPortrait } from '../../portrait/form-portrait-change.js';
import { formPortraitRows } from '../../portrait/form-portraits.js';
import { isPortraitFileRecord, portraitFileKnownGone } from '../../portrait/portrait-file.js';
import { clip, isObject } from './shared-text.js';

/** The pack's forms that name a picture, as `[{ form, file }]` (castForms' rows never carry it: they are stored as the dossier's forms). */
export function castFormPictures(raw) {
    return (Array.isArray(raw) ? raw : []).filter(isObject).map(item => ({ form: clip(item.name, 120), file: clip(item.portrait, 120) })).filter(item => item.form && item.file);
}

/**
 * The names of the forms of a cast dossier that may be given the pack's picture now: forms the dossier has, with no picture kept in it (one whose file is known
 * gone does not count), none of the reader's in `held` (the person's `state.formPortraitAssets`), none the reader removed, and room for one more.
 */
export function castFormsWanting(npc, held = {}) {
    if (!isObject(npc) || !isObject(npc.castFrom) || !npc.castFrom.key || !Array.isArray(npc.appearanceForms)) return [];
    const full = new Set([...formPortraitRows(npc.formPortraits).filter(row => row.removed || !portraitFileKnownGone(row)).map(row => formKey(row.form)),
        ...Object.values(held ?? {}).filter(picture => picture?.dataUrl).map(picture => formKey(picture.form))]);
    return npc.appearanceForms.map(form => String(form?.name ?? '')).filter(name => formKey(name) && !full.has(formKey(name)) && formPortraitRoom(npc, name, held));
}

/** The dossier with the pack's picture of that form (a file reference; a new object), or the dossier unchanged when it may not be given. */
export function applyCastFormPortrait(npc, form, picture, held = {}) {
    if (!isPortraitFileRecord(picture) || picture.dataUrl || !castFormsWanting(npc, held).some(name => formKey(name) === formKey(form))) return npc;
    return withFormPortrait(npc, form, picture, held);
}

const bareKey = name => formKey(String(name ?? '').replace(/\s*\([^()]*\)\s*$/, ''));

/**
 * The name the dossier has for the pack's `form` (`packForms`: the names of all the pack's forms of that person), or '': the same name, else the one form that is
 * the same but for a last part in brackets on one of the two ("Moon form" and "Moon form (new and full moon)", a pack's renamed form), when no other fits.
 */
export function dossierFormFor(npc, packForms, form) {
    const own = (Array.isArray(npc?.appearanceForms) ? npc.appearanceForms : []).map(item => String(item?.name ?? ''));
    const same = own.find(name => formKey(name) === formKey(form));
    if (same) return same;
    const bare = bareKey(form);
    const fits = bare ? own.filter(name => bareKey(name) === bare) : [];
    const alike = packForms.filter(name => bareKey(name) === bare);
    return fits.length === 1 && alike.length === 1 && [formKey(fits[0]), formKey(form)].includes(bare) ? fits[0] : '';
}
