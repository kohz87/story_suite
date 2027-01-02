// Story Director v2, part **cast**: who else the "People here" line may name when the party is not in their town: the people of a town close by while the
// party is on a road or in the wilds (a reply that starts at a ditch two miles out can end at the village gate: owner, 2 Jan, a made-up healer stood in for
// Kel), and those of a town the reader's message names (they may be there before the reply is over). Pure: read from the atlas and the message each reply.

import { isSettlementKind } from '../../../scene/settlement-kind.js';
import { ask } from '../entries.js';

const NEAR_KM = 10;
const NEAR_DAYS = 0.25;   // (a road with no length told)
const KIND_WORD = /\s+(?:village|town|city|hamlet|outpost)$/iu;

const townOf = (where, party) => {
    const spot = party.locate(where);
    return spot?.key ? [spot, ...spot.up].find(one => isSettlementKind(one.kind)) ?? null : null;
};

function isNear(from, to, query) {
    const trip = typeof query === 'function' ? ask(query, 'atlas.travel', { from, to }, null) : null;
    if (!trip) return false;
    return Number.isFinite(trip.km) ? trip.km <= NEAR_KM : Number.isFinite(trip.days) && trip.days <= NEAR_DAYS;
}

// The town's name in the message as whole words, its "Village" or "Town" left off or not ("back to Bluewatch").
const names = (town, said) => [town, town.replace(KIND_WORD, '')].some(name => name.length >= 4
    && new RegExp(`(?<![\\p{L}\\p{N}_])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}_])`, 'iu').test(said));

/** `frame`: `{ party, query, said }` (hooks-parts/frame.js); `open`: the party is in no settlement. → `(where)` → the town's name when its people may be named, else ''. */
export function nearbyTown({ party, query = null, said = '' }, open) {
    if (typeof party?.locate !== 'function' || party.old) return () => '';
    const memo = new Map();
    const fits = town => names(town, String(said ?? '')) || (open && isNear(party.place, town, query));
    return where => {
        const town = where ? townOf(where, party)?.name : '';
        if (!town) return '';
        if (!memo.has(town)) memo.set(town, fits(town));
        return memo.get(town) ? town : '';
    };
}
