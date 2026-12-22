// The map as the next message will save it, for the reader's eyes only: the place the story just moved to goes on the map with the next message
// (beforeGenerate's `atlas.visit`), so until then the same visit is run on a copy and the map is drawn from that. Nothing is stored. Pure.

import { deepFreeze } from '../../../core/ops/freeze.js';
import { visit } from './capture.js';
import { findPlace, keyOf } from './domain.js';

/** What the id of a place starts with that only the copy has. */
export const NEW_PLACE = 'new:';

// The state's atlas → the last visit asked of it ({ text, packs, atlas }), so the many questions of one drawn page run it once.
const seen = new WeakMap();

/**
 * The atlas with `payload` (an `atlas.visit`) run on it, or null when it cannot be. `packs`: what tells one set of packs from another (compared by
 * identity); `map`: the reader's map settings, which say where north is for a place the story told the way to.
 */
export function afterVisit(atlas, payload, query, { packs, map } = {}) {
    const text = JSON.stringify([payload, map]);
    const last = seen.get(atlas);
    if (last && last.text === text && last.packs === packs) return last.atlas;
    const out = run(atlas, payload, query, map);
    seen.set(atlas, { text, packs, atlas: out });
    return out;
}

function run(atlas, payload, query, map) {
    const copy = structuredClone(atlas);
    let turn = 0;
    const ctx = {
        rev: Number.MAX_SAFE_INTEGER, rng: () => ((turn += 1) * 0.6180339887) % 1, draft: () => copy, query, settings: () => ({ map }),
        fail: (_code, message) => { throw new Error(message); },
    };
    try {
        visit(ctx, payload);
    } catch {
        return null;
    }
    if (!findPlace(copy, copy.here)) return null;
    // (a place it made, the scene's or the town it had to make for it, has not the id the next message will give it, so its id says so)
    const ids = new Map(Object.values(copy.places).filter(place => !atlas.places[place.id]).map(place => [place.id, `${NEW_PLACE}${keyOf(place.name)}`]));
    const now = id => ids.get(id) ?? id;
    copy.places = Object.fromEntries(Object.values(copy.places).map(place => [now(place.id), { ...place, id: now(place.id), ...(place.parent ? { parent: now(place.parent) } : {}) }]));
    copy.keys = Object.fromEntries(Object.entries(copy.keys).map(([alias, id]) => [alias, now(id)]));
    copy.here = now(copy.here);
    return deepFreeze(copy);
}
