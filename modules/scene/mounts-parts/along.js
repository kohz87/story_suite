// Which mounts and carts go along when the party travels: those with it; with none, those at the scene's place; with none, those elsewhere in its town (a horse tied outside).
// ("Rav", a rider the chat's state does not name: with none of those, a `where` that is a person's name and no known place counts; the persona is never asked, as a rename would
// change an old trip.) One left in another town never sets the pace (owner, 30 Dec: a handcart in Auvoth slowed the ride home from Bluewatch).

import { foldKey } from '../../../core/text.js';
import { partyNames } from '../../inventory/gear/carry-parts/party-names.js';
import { knownSpots, spotWords } from '../../inventory/known-spots.js';
import { isGone } from '../../inventory/mount-words.js';
import { standing } from '../../inventory/mount-stand.js';

const NAMED = /^\p{Lu}[\p{L}\p{M}'’-]*(?:\s+\p{Lu}[\p{L}\p{M}'’-]*){0,2}$/u;
const townOf = place => foldKey(String(place ?? '').split(' / ')[0]).replace(/^the\s+/, '');

/** Those of `rows` (mountRows') that go along, in order; `query(name, args)` tells the party's names and the packs' places. */
export function alongRows(state, rows, query = null) {
    if (!rows.length) return rows;
    const here = state?.domains?.scene?.place?.name ?? '';
    const crew = query ? partyNames(query, { persona: false }) : [];
    const spots = knownSpots(state?.domains ?? {}, query);
    const stand = (row, at) => standing(row.where, { here: at, crew, spots, placed: row.placed === true });
    const travelling = rows.filter(row => stand(row, '').withParty);
    if (travelling.length) return travelling;
    const beside = rows.filter(row => stand(row, here).withParty);
    if (beside.length) return beside;
    const inTown = here ? rows.filter(row => { const { place } = stand(row, here); return Boolean(place) && townOf(place) === townOf(here); }) : [];
    if (inTown.length) return inTown;
    const known = key => spots.named(key) !== null || spots.spots(key).length > 0;
    return rows.filter(row => NAMED.test(row.where.trim()) && !isGone(row.where, crew) && !known(spotWords(row.where).join(' ')));
}
