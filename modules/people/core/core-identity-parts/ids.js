/* NPC State identity: slugifying a name and making a unique NPC id. */
import { normalizeName } from '../core-text.js';

export function slugify(value) {
    const slug = normalizeName(value).replace(/\s+/g, '-').replace(/^-+|-+$/g, '');
    return slug || 'npc';
}

export function makeNpcId(name, existingIds = []) {
    const base = `npc_${slugify(name)}`;
    if (!existingIds.includes(base)) return base;
    let i = 2;
    while (existingIds.includes(`${base}_${i}`)) i += 1;
    return `${base}_${i}`;
}


/**
 * Prompt-only projection: records with unique persistent ids have a total,
 * locale-independent order. Never reorder stored rosters or chronological
 * arrays. Legacy/unidentified records keep their original order rather than
 * guessing an identity, dropping a person, or choosing between duplicates.
 */
export function promptRoster(records) {
    const list = Array.isArray(records) ? [...records] : [];
    const ids = new Set();
    for (const record of list) {
        const id = record?.id;
        if (typeof id !== 'string' || !id || ids.has(id)) return list;
        ids.add(id);
    }
    return list.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
