// (cast portraits) The pictures a dossier keeps as files, on their way out of a chat and into one: a bundle carries the pictures themselves.
// A form's kept file travels as the bundle's form portrait of that form (its hash and type are the mark that it was a file), and its "removed" mark in the dossier.
import { readPortraitFileDataUrl, savePortraitFile } from '../storage/storage.js';
import { isPortraitFileRecord } from '../portrait/portrait-file.js';
import { formPortraitKey, normalizeFormPortraitAssets } from '../core/core.js';
import { withFormPortrait } from '../portrait/form-portrait-change.js';
import { formPortraitRows } from '../portrait/form-portraits.js';

// A file-form record with its picture read back (its hash and type stay), or null when the file is gone.
async function inlined(portrait) {
    const dataUrl = await readPortraitFileDataUrl(portrait);
    if (!dataUrl) return null;
    const { path, ...rest } = portrait;
    return { ...rest, dataUrl, mime: portrait.type };
}

// The reverse: a picture the bundle marks as a file (hash and type) written as the same content-named file when it is absent, as its file record. Any other
// main portrait (an upload, a generated one, an older bundle) stays as it was; so does any whose file cannot be written. A form's picture is filed
// in any case (`always`).
async function filed(portrait, headers, always = false) {
    if (!portrait?.dataUrl || !(always || (portrait.hash && portrait.type))) return portrait;
    const record = await savePortraitFile(portrait.dataUrl, { headers });
    if (!record) return portrait;
    const { dataUrl, mime, binary, ...rest } = portrait;
    return { ...rest, ...record };
}

/** The state's `{ npcs, formPortraitAssets }` for an export, every kept file read back; one that is gone leaves the normal no-portrait look. */
export async function portraitFilesInlined(state) {
    const formPortraitAssets = normalizeFormPortraitAssets(state?.formPortraitAssets);
    const npcs = await Promise.all((state?.npcs || []).map(async npc => {
        let out = isPortraitFileRecord(npc?.portrait) ? { ...npc, portrait: await inlined(npc.portrait) } : npc;
        for (const row of formPortraitRows(npc?.formPortraits).filter(item => !item.removed)) {
            const picture = await inlined(row);
            const key = formPortraitKey(row.form);
            if (picture && !formPortraitAssets[npc.id]?.[key]) formPortraitAssets[npc.id] = { ...(formPortraitAssets[npc.id] || {}), [key]: picture };
            out = withFormPortrait(out, row.form, null);
        }
        return out;
    }));
    return { npcs, formPortraitAssets };
}

/** An imported state's `{ npcs, formPortraitAssets }` with the pictures marked as files, and every form's, kept as files. */
export async function portraitFilesFromBundle(state, headers) {
    const formPortraitAssets = normalizeFormPortraitAssets(state?.formPortraitAssets);
    const npcs = await Promise.all((state?.npcs || []).map(async npc => {
        let out = npc?.portrait ? { ...npc, portrait: await filed(npc.portrait, headers) } : npc;
        for (const [key, picture] of Object.entries(formPortraitAssets[npc?.id] || {})) {
            const record = await filed(picture, headers, true);
            if (!isPortraitFileRecord(record) || record.dataUrl) continue;
            out = withFormPortrait(out, picture.form, record, formPortraitAssets[npc.id]);
            delete formPortraitAssets[npc.id][key];
        }
        return out;
    }));
    return { npcs, formPortraitAssets: normalizeFormPortraitAssets(formPortraitAssets) };
}
