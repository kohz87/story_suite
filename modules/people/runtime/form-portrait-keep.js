// The reader's own picture of one of a person's forms, set and taken away: kept in the dossier as a file reference (portrait/form-portraits.js), which the
// store holds and every view reads; one that could not be written as a file stays image data in `state.formPortraitAssets`, as before. Either wins over the
// pack's, and for a person of the pack a removal is marked, so the pack's is not put back.

import { formPortraitKey, normalizeFormPortraitAssets } from '../core/core.js';
import { formPortraitRows, withFormPortrait } from '../portrait/form-portraits.js';

const MAX = 8;

// The person's pictures kept as image data, with one form's set (or, with null, taken out).
function setHeld(state, id, key, picture) {
    const assets = normalizeFormPortraitAssets(state.formPortraitAssets);
    const forms = { ...(assets[id] || {}) };
    if (picture) forms[key] = picture; else delete forms[key];
    if (Object.keys(forms).length) assets[id] = forms; else delete assets[id];
    if (Object.keys(assets).length || state.formPortraitAssets) state.formPortraitAssets = assets;
}

/** `npc` (a record of `state`) with the reader's picture of `form`; its new record is put in `state.npcs`. `hasForm(name)`: whether the dossier still has that form. Throws at the limit. */
export function keepFormPortrait(state, npc, form, portrait, hasForm) {
    const key = formPortraitKey(form);
    const held = normalizeFormPortraitAssets(state.formPortraitAssets)[npc.id] || {};
    const names = [...formPortraitRows(npc.formPortraits).filter(row => !row.removed).map(row => row.form), ...Object.values(held).map(picture => picture.form)];
    let next = npc;
    if (!names.some(name => formPortraitKey(name) === key) && names.length >= MAX) {
        // Images for forms that were renamed or removed from this dossier give way first.
        const gone = names.filter(name => !hasForm(name));
        if (!gone.length) throw new Error(`Each NPC can keep at most ${MAX} form portraits.`);
        for (const name of gone) { next = withFormPortrait(next, name, null); setHeld(state, npc.id, formPortraitKey(name), null); }
    }
    const { dataUrl } = portrait;
    next = withFormPortrait(next, form, dataUrl ? (npc.castFrom?.key ? { removed: true } : null) : portrait);
    setHeld(state, npc.id, key, dataUrl ? portrait : null);
    state.npcs = state.npcs.map(item => (item.id === npc.id ? next : item));
}

/** Takes the picture of `form` away; false when that form has none. */
export function dropFormPortrait(state, npc, form) {
    const key = formPortraitKey(form);
    const held = Boolean(key && state.formPortraitAssets?.[npc.id]?.[key]);
    const kept = formPortraitRows(npc.formPortraits).some(row => !row.removed && formPortraitKey(row.form) === key);
    if (!held && !kept) return false;
    if (held) setHeld(state, npc.id, key, null);
    const next = withFormPortrait(npc, form, npc.castFrom?.key ? { removed: true } : null);
    state.npcs = state.npcs.map(item => (item.id === npc.id ? next : item));
    return true;
}
