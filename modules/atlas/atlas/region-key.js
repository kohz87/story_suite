// A region by any of its spellings: a pack's places carry their region by id ("valegard-region"), the story writes its name ("Valegard");
// both are one region on the map's layers and when a new place is put beside the last one (parent-parts/settle.js).

import { keyOf } from './domain.js';

/** The packs' regions (`packs.content` kind regions: `{ id, name, aliases? }`), [] when the packs cannot say. */
export function packRegions(query) {
    if (typeof query !== 'function') return [];
    try { const out = query('packs.content', { kind: 'regions' }); return Array.isArray(out) ? out : []; } catch { return []; }
}

/**
 * `{ key, name }` for region text, given the packs' regions: `key(text)` is the key of the pack region the text names by id, name or
 * alias, else the text's own key; `name(text)` is that pack region's name, else the text as written.
 */
export function regionReader(regions) {
    const known = new Map();
    for (const row of Array.isArray(regions) ? regions : []) {
        if (typeof row?.id !== 'string' || !keyOf(row.id)) continue;
        for (const word of [row.id, row.name, ...(Array.isArray(row.aliases) ? row.aliases : [])]) {
            if (typeof word === 'string' && keyOf(word) && !known.has(keyOf(word))) known.set(keyOf(word), row);
        }
    }
    const rowOf = text => known.get(keyOf(String(text ?? '')));
    return {
        key: text => (rowOf(text) ? keyOf(rowOf(text).id) : keyOf(String(text ?? ''))),
        name: text => (typeof rowOf(text)?.name === 'string' && keyOf(rowOf(text).name) ? rowOf(text).name : String(text ?? '')),
    };
}
