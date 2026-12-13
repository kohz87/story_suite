// The reader's own picture of one of a person's forms, set and taken away: kept in the dossier as a file reference (portrait/form-portraits.js), which the
// store holds and every view reads; one that could not be written as a file stays image data in `state.formPortraitAssets`, as before. Either wins over the
// pack's, and for a person of the pack a removal is marked, so the pack's is not put back.

import { formPortraitKey, normalizeFormPortraitAssets } from '../core/core.js';
import { formPortraitRoom, withFormPortrait } from '../portrait/form-portrait-change.js';
import { formPortraitRows, formPortraitsByName } from '../portrait/form-portraits.js';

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
    const held = () => state.formPortraitAssets?.[npc.id];
    let next = npc;
    if (!formPortraitRoom(next, form, held())) {
        // Images for forms that were renamed or removed from this dossier give way first.
        const gone = Object.keys(formPortraitsByName(next, held())).filter(name => !hasForm(name));
        if (!gone.length) throw new Error('Each NPC can keep at most 8 form portraits.');
        for (const name of gone) { next = withFormPortrait(next, name, null); setHeld(state, npc.id, formPortraitKey(name), null); }
    }
    // Image data is shown before the dossier's row and keeps the pack's picture out, so the row stays: after a reload without the image data it is what is left.
    const image = Boolean(portrait.dataUrl);
    if (!image) next = withFormPortrait(next, form, portrait, held());
    setHeld(state, npc.id, formPortraitKey(form), image ? portrait : null);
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
