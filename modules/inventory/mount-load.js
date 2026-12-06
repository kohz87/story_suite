// What a story mount or cart holds (static rule mark `cartLoad`, owner 6 Dec). A stack sitting on a story mount has `on: '<the mount's row key>'`
// (`m:iron-hubbed handcart`, the key under /domains/scene/mounts: it stays when the mount is renamed); what is in a bag on the mount is on it too
// (the `in` chain's root). While the mount travels with the party the load is the party's as ever; a stabled mount's load is at the mount's place.
// An `on` whose mount is gone (the reply that made it was deleted) reads as carried loose. Pure.

import { travelsWith } from './gear/carry-parts/mount-travel.js';
import { partyNames } from './gear/carry-parts/party-names.js';
import { holderOf } from './container-holder.js';

// "stabled at the Stray Oar", "left in Low Ford" → the place; any other text is the place as written.
const AT = /^\s*(?:(?:stabled|left|kept|tied|tethered|waiting|boarded|housed)(?:\s+up)?\s+)?(?:at|in)\s+/i;

/** The place a mount's `where` names while it is stabled. */
export const placeWords = where => String(where ?? '').replace(AT, '').trim() || String(where ?? '').trim();

/** `scene` (the scene domain) and `crew` (the party's names) → `Map(key → { name, withParty, place })`, `place` null while the mount travels with the party. */
export function mountStands(scene, crew = []) {
    const out = new Map();
    const rows = scene?.mounts && typeof scene.mounts === 'object' ? Object.entries(scene.mounts) : [];
    for (const [key, row] of rows) {
        if (!row || typeof row.name !== 'string' || !row.name.trim()) continue;
        const withParty = travelsWith(row.where, scene.place?.name ?? '', crew);
        out.set(key, { name: row.name, withParty, place: withParty ? null : placeWords(row.where) });
    }
    return out;
}

/** The stands of the state's mounts: the party's names are the ones the chat holds (`stored`), or with the live persona too. `query(name, args)` answers the host's queries. */
export function standsOf(state, query, stored = true) {
    const scene = state?.domains?.scene;
    if (!scene?.mounts || !Object.keys(scene.mounts).length) return new Map();
    return mountStands(scene, partyNames(query, { persona: !stored }));
}

/** `{ key, name, withParty, place }` for the mount a stack is on (itself, or the container it is in, at any depth), or null: it is on none, or its mount is gone. */
export function standOf(inv, stands, stack) {
    const seen = new Set();
    for (let at = stack; at && !seen.has(at.id); at = inv.stacks[holderOf(inv, at)]) {
        seen.add(at.id);
        if (typeof at.on !== 'string') continue;
        // (worn, or left at a place, it is not on the mount any more)
        if (at.equipped !== null || at.place !== undefined) return null;
        const stand = stands.get(at.on);
        return stand ? { key: at.on, ...stand } : null;
    }
    return null;
}

/** The stacks that are on a stabled mount (not travelling with the party), as a predicate: their load is at the mount's place. */
export const stabledOf = (inv, stands) => stack => standOf(inv, stands, stack)?.withParty === false;
