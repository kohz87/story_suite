// What NPC State holds about the people your things can go to (B2, bag-engine item 3). The inventory keeps no link to a person: it reads their
// keepsakes here, and writes one through NPC State's own `people.fields` (edit-parts/keepsake-edit.js).

import { normalizeStoryList, BUILT_IN_LIMITS } from '../people/core/core-record-parts/built-in-fields.js';
import { cleanName } from '../scene/names.js';

const listOf = record => normalizeStoryList(record?.keepsakes, BUILT_IN_LIMITS.keepsakes);

/** Every stored person, in dossier order, with the keepsakes they hold: `[{ id, name, keepsakes: [{ name, description }] }]`. */
export function keepsakePeople(state) {
    const people = state?.domains?.people;
    return (Array.isArray(people?.order) ? people.order : []).filter(id => people.npcs?.[id])
        .map(id => ({ id, name: String(people.npcs[id].name ?? ''), keepsakes: listOf(people.npcs[id]) }));
}

/**
 * The person a line or the reader names (by name, alias or ID): `{ id, name, keepsakes, locked }`, or null (nobody by that name, two
 * people share it, or NPC State holds no one). `locked`: the reader locked their keepsakes, so the story may not change them.
 */
export function personNamed(ctx, written) {
    const name = cleanName(String(written ?? ''));
    if (!name) return null;
    let record = null;
    try { record = ctx.query('people.dossier', /^npc_/.test(String(written)) ? { id: String(written) } : { name: String(written).trim() }); } catch { record = null; }
    if (!record) return null;
    return {
        id: record.id, name: String(record.name ?? name), keepsakes: listOf(record),
        locked: Array.isArray(record.manualProfileFields) && record.manualProfileFields.includes('keepsakes'),
    };
}

/** The keepsake of `person` an item name means (case ignored, and any of the item's `names`), or null. */
export function keepsakeNamed(person, ...names) {
    const wanted = new Set(names.filter(Boolean).map(name => cleanName(name).toLowerCase()));
    return person?.keepsakes.find(entry => wanted.has(cleanName(entry.name).toLowerCase())) ?? null;
}
