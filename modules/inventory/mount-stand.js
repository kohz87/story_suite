// Where a mount stands, from its `where`: with the party, or at which place. The one reading the Bag, the carry limit, the narrator's lines and a story line
// share. With the known places (`spots`: known-spots.js; rule mark `mountPlace`) a mount whose words name the scene's place is with the party there, as one
// "stabled at <the scene's place>" always was; without them it reads as before the mark. Pure.

import { travelsWith } from './gear/carry-parts/mount-travel.js';
import { bareOnce, bareWhere, spotOf } from './mount-spot.js';
import { placeWords } from './mount-load.js';
import { isGone } from './mount-words.js';
import { spotWords } from './known-spots.js';
import { trimText } from '../scene/names.js';
import { WHERE_SHOWN } from '../scene/mounts-parts/caps-told.js';

// The end of a `where` that was cut: "… the eastern bank of Ninebarge…" was kept so before the whole of it was (rule mark `mountWhole`).
const CUT = /\s*(?:…|\.{3})$/u;
// Whether the cut text ends in the start of `name`, written as a name, at least three letters of it.
function endsIn(cut, name) {
    const words = name.normalize('NFKC').replace(/^the\s+/iu, '').trim();
    for (let n = Math.min(words.length, cut.length); n >= 3; n -= 1) {
        const start = cut.length - n;
        if (cut.endsWith(words.slice(0, n)) && /^\p{Lu}/u.test(words) && !/[\p{L}\p{N}]/u.test(cut[start - 1] ?? '')) return true;
    }
    return false;
}
// How a cut `where` that names no known place stands to the scene's: it names it, or its spot ("Tarn / East-Wall Meadows": "… in the East-W…") → with the party; only its town → there.
function cutStand(where, here) {
    const cut = where.normalize('NFKC').replace(CUT, '');
    const [town, ...spot] = here.split(' / ');
    if (endsIn(cut, spot.length ? spot.at(-1) : town)) return { withParty: true, place: null };
    return spot.length && endsIn(cut, town) ? { withParty: false, place: town } : null;
}

// The place the reader typed in the Bag's Edit for it ("Shed in Tarn", kept as "stabled at …" when it would read as travelling): its own words, or a known place so called.
function placedAt(where, spots) {
    const typed = String(where).replace(/^stabled at /u, '');
    return spots.named(spotWords(typed).join(' ')) ?? typed;
}

/**
 * `{ withParty, place, reach? }` for a `where` (`place` null while it is with the party; `reach`: what the scene's place is held to for its load when that is
 * not `place`, its own words for a spot of the town nobody knows, as before the mark): `here` the scene's place, `crew` the party's names, `spots` the known places or null (`spots.cuts` false: a reply without the `mountWhole` mark; `spots.gone` false: one without `townLoad`),
 * `placed` whether the reader typed the `where` as a place in the Bag's Edit.
 */
export function standing(where, { here = '', crew = [], spots = null, placed = false } = {}) {
    if (!spots) return travelsWith(where, here, crew) ? { withParty: true, place: null } : { withParty: false, place: placeWords(where) };
    // ("ridden off by Brock", "impounded at Tarn": with nobody of the party, and nowhere its load can be had)
    if (!placed && spots.gone !== false && isGone(where, crew)) return { withParty: false, place: trimText(String(where), WHERE_SHOWN) };
    if (travelsWith(spots.cuts === false ? bareOnce(where) : bareWhere(where, crew), here, crew)) return { withParty: true, place: null };
    if (placed) return { withParty: false, place: placedAt(where, spots) };
    const { place, somewhere } = spotOf(String(where), spots);
    const cut = spots.cuts !== false && here && CUT.test(String(where)) && spots.named(spotWords(place).join(' ')) === null ? cutStand(String(where), here) : null;
    if (cut) return cut;
    const same = here !== '' && spotWords(place).join(' ') === spotWords(here).join(' ');
    return same ? { withParty: true, place: null } : { withParty: false, place, ...(somewhere ? { reach: placeWords(where) } : {}) };
}
