// The story's mounts and carts (`mounts.list`, none while Mounts is off) as the Bag shows them: each with the number the carry limit uses
// for it, and where it goes: with the party under whoever rides it (the reader when no companion is named), else under the place it is
// stabled at. Pure over the state and the queries; nothing stored changes.

import { foldKey } from '../../core/text.js';
import { namesMember, ridersOf } from '../scene/mounts-parts/riders.js';
import { MAX_WHERE } from '../scene/mounts-parts/caps-text.js';
import { travelsWith } from './gear/carry-parts/mount-travel.js';
import { partyNames } from './gear/carry-parts/party-names.js';
import { mountRowsOf, readerLoad } from './queries-parts/own-load.js';

// "stabled at the Stray Oar", "left in Low Ford" → the place; any other text is the place as written.
const AT = /^\s*(?:(?:stabled|left|kept|tied|tethered|waiting|boarded|housed)(?:\s+up)?\s+)?(?:at|in)\s+/i;
const placeKey = text => foldKey(text).replace(/^the\s+/, '');

// The place a `where` names: one the Bag already has when it is that one (a leading "the" does not count).
function placeOf(where, known) {
    const said = String(where).replace(AT, '').trim() || String(where).trim();
    const found = known.find(place => placeKey(place) === placeKey(said));
    if (found === undefined) known.push(said);
    return found ?? said;
}

// Whose Equipment a mount with the party is under: the reader's when they ride it or no companion does.
function ownerOf(where, people, query) {
    const riders = ridersOf(where, partyNames(query));
    let persona = '';
    try { persona = String(query('persona.name') ?? '').trim(); } catch { persona = ''; }
    if (riders.some(rider => foldKey(rider) === 'you' || (persona && namesMember(rider, [persona])))) return 'party';
    const companion = riders.map(rider => people.find(person => namesMember(rider, [person.name]))).find(Boolean);
    return companion ? String(companion.id) : 'party';
}

/** `[{ name, carry, where, owner, place }]` for every mount row, in story order: `place` null while it is with the party (`owner` 'party' or a companion's ID), else where it is stabled. `people`: `[{ id, name }]`; `known`: the places the Bag has. */
export function storyMountsOf(state, tools, env, { people = [], known = [] } = {}) {
    const held = state?.domains?.scene?.mounts;
    if (!held || !Object.keys(held).length) return [];
    const rows = mountRowsOf(tools).filter(row => typeof row?.name === 'string' && row.name.trim() !== '');
    if (!rows.length) return [];
    const { animals } = readerLoad(state, tools, env);
    const query = (name, args) => tools?.query?.(name, args);
    const places = [...known];
    return rows.map((row, n) => {
        const where = String(row.where ?? '');
        const withParty = animals[n].withParty;
        return { name: row.name, carry: animals[n].carry, where, owner: withParty ? ownerOf(where, people, query) : 'party', place: withParty ? null : placeOf(where, places) };
    });
}

/** The `where` that stables a mount at `place`: the place's name, with "stabled at" when the name alone would read as travelling ("Travellers' Rest"). */
export function stabledAt(place) {
    const where = travelsWith(place, '', []) ? `stabled at ${place}` : String(place);
    return Array.from(where).slice(0, MAX_WHERE).join('');
}
