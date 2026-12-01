// Who is travelling with you, as the interaction policy reads it (core: no module words). NPC State answers `people.travelling` (rows
// { id, name, aliases, present }); the names and aliases are read once, at the first stage of an interaction, and recorded in its policy as
// `policy.travelling` (sorted keys), so a swipe, a middle delete or a later change of who travels replays the same choosers.

export const TRAVELLING_QUERY = 'people.travelling';

/** A name's key for matching: trimmed, spaces made one, lower case. */
export const travelKey = name => String(name ?? '').trim().replace(/\s+/gu, ' ').toLowerCase();

/** The sorted, unique keys of everyone travelling with the reader (names and aliases); [] when the query is missing, throws or has no list. */
export function travellingAt(query) {
    let rows = null;
    try { rows = typeof query === 'function' ? query(TRAVELLING_QUERY, {}) : null; } catch { rows = null; }
    if (!Array.isArray(rows)) return [];
    const keys = rows.filter(row => row && typeof row === 'object').flatMap(row => [row.name, ...(Array.isArray(row.aliases) ? row.aliases : [])])
        .map(travelKey).filter(Boolean);
    return [...new Set(keys)].sort();
}
