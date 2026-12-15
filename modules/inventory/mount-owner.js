// Whose a story mount or cart travelling with the party is (owner, 15 Dec: "led by Az" is Az's filly, so it adds to Az's limit, not the reader's):
// the companion its `where` names as rider or leader, else the reader's ('party'). The Bag shows it under that person, and their limit counts it.

import { foldKey } from '../../core/text.js';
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
 * Whose Equipment and limit a mount with the party is under: 'party' when the reader rides it or no companion does, else the first named
 * companion's ID. `party`: the names the party is called by (gear/carry-parts/party-names.js); `people`: `[{ id, name }]`; `persona`: the
 * reader's name, '' for a story line (judged without the live persona name).
 */
export function mountOwnerOf(where, { party = [], people = [], persona = '' } = {}) {
    const riders = ridersIn(where, party);
    if (riders.some(rider => foldKey(rider) === 'you' || (persona && namesMember(rider, [persona])))) return 'party';
    const companion = riders.map(rider => people.find(person => namesMember(rider, [person.name]))).find(Boolean);
    return companion ? String(companion.id) : 'party';
}
