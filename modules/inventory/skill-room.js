// What a container of the reader's holds when it is called as one of their skills ("Hollow"): the skill's description and rank say it (the
// `skills.rooms` query; Skills off or absent, or no number in the words: the carry the container has). A bag or box of the reader's only, never a
// mount or cart, never a companion's thing. Its own stored carry is left as it is.

import { aliasKey } from '../scene/names.js';

/**
 * → `roomFor(name)`: `{ skill, room }` or null, asked of Skills once, at the first name asked. `skills`: the reader's skill rows to read instead of
 * the present ones (a story line's: as its reply began).
 */
export function skillRooms(query, skills = undefined) {
    let rooms = null;
    return name => {
        if (rooms === null) {
            let rows = null;
            try { rows = query('skills.rooms', skills ? { skills } : {}); } catch { rows = null; }
            rooms = new Map((Array.isArray(rows) ? rows : []).map(row => [aliasKey(row.name), row]));
        }
        return rooms.get(aliasKey(name)) ?? null;
    };
}

/** `carrier` (carrierOf's answer for `stack`, an item called `name`) with its skill's room as its `carry` and that skill's name as `skill`; as it is when no skill says. */
export function withRoom(carrier, stack, name, roomFor) {
    if (!carrier || !roomFor || carrier.kind !== 'bag' || (stack.owner ?? 'party') !== 'party') return carrier;
    const found = roomFor(name);
    return found ? { ...carrier, carry: found.room, skill: found.skill } : carrier;
}
