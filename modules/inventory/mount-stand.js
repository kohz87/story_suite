// Where a mount stands, from its `where`: with the party, or at which place. The one reading the Bag, the carry limit, the narrator's lines and a story line
// share. With the known places (`spots`: known-spots.js; rule mark `mountPlace`) a mount whose words name the scene's place is with the party there, as one
// "stabled at <the scene's place>" always was; without them it reads as before the mark. Pure.

import { travelsWith } from './gear/carry-parts/mount-travel.js';
import { bareWhere, spotOf } from './mount-spot.js';
import { placeWords } from './mount-load.js';
import { spotWords } from './known-spots.js';

/**
 * `{ withParty, place, reach? }` for a `where` (`place` null while it is with the party; `reach`: what the scene's place is held to for its load when that is
 * not `place`, its own words for a spot of the town nobody knows, as before the mark): `here` the scene's place, `crew` the party's names, `spots` the known places or null.
 */
export function standing(where, { here = '', crew = [], spots = null } = {}) {
    if (!spots) return travelsWith(where, here, crew) ? { withParty: true, place: null } : { withParty: false, place: placeWords(where) };
    if (travelsWith(bareWhere(where), here, crew)) return { withParty: true, place: null };
    const { place, somewhere } = spotOf(String(where), spots);
    const same = here !== '' && spotWords(place).join(' ') === spotWords(here).join(' ');
    return same ? { withParty: true, place: null } : { withParty: false, place, ...(somewhere ? { reach: placeWords(where) } : {}) };
}
