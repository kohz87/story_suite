// Whose a story mount or cart travelling with the party is (owner, 15 Dec: "led by Az" is Az's filly, so it adds to Az's limit, not the reader's):
// the first rider or leader its `where` names, when that is a companion travelling with the reader; anyone else first (the reader, "you", a
// stranger) or nobody named makes it the reader's ('party'). The persona name is never needed, so the Bag and a story line's carry check agree.

import { namesMember, ridersOf } from '../scene/mounts-parts/riders.js';

// The riders a `where` names: the whole of it, else its last part after a comma that names any ("with the party, ridden by Ys", as the
// story often writes it, owner 10 Dec: read whole it named nobody, so a companion's mount was put under the reader every reply).
function ridersIn(where, party) {
    const whole = ridersOf(where, party);
    if (whole.length) return whole;
    const parts = String(where ?? '').split(/[,;]/).slice(1).reverse();
    return parts.map(part => ridersOf(part, party)).find(found => found.length) ?? [];
}

/**
 * Whose Equipment and limit a mount with the party is under: the first named rider's ID when they are one of `people` (`[{ id, name }]`, the
 * companions), else 'party'. `party`: the names the chat holds for the party (gear/carry-parts/party-names.js, without the persona), for a bare list of riders.
 */
export function mountOwnerOf(where, { party = [], people = [] } = {}) {
    const first = ridersIn(where, party)[0];
    const companion = first === undefined ? null : people.find(person => namesMember(first, [person.name]));
    return companion ? String(companion.id) : 'party';
}
