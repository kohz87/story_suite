// The story's mounts and carts (`mounts.list`, none while Mounts is off) as the Bag shows them: each with the number the carry limit uses
// for it, and where it goes: with the party under whoever rides it (the reader when no companion is named), else under the place it is
// stabled at. Pure over the state and the queries; nothing stored changes.

import { foldKey } from '../../core/text.js';
import { namesMember, ridersOf } from '../scene/mounts-parts/riders.js';
import { MAX_WHERE } from '../scene/mounts-parts/caps-text.js';
import { travelsWith } from './gear/carry-parts/mount-travel.js';
import { partyNames } from './gear/carry-parts/party-names.js';
import { mountRowsOf, readerLoad } from './queries-parts/own-load.js';
import { placeWords } from './mount-load.js';

const placeKey = text => foldKey(text).replace(/^the\s+/, '');

// The place a `where` names: one the Bag already has when it is that one (a leading "the" does not count).
function placeOf(where, known) {
    const said = placeWords(where);
    const found = known.find(place => placeKey(place) === placeKey(said));
    if (found === undefined) known.push(said);
    return found ?? said;
}

// The riders a `where` names: the whole of it, else its last part after a comma that names any ("with the party, ridden by Ys", as the
// story often writes it, owner 10 Dec: read whole it named nobody, so a companion's mount was put under the reader every reply).
function ridersIn(where, party) {
    const whole = ridersOf(where, party);
    if (whole.length) return whole;
    const parts = String(where ?? '').split(/[,;]/).slice(1).reverse();
    return parts.map(part => ridersOf(part, party)).find(found => found.length) ?? [];
}

// Whose Equipment a mount with the party is under: the reader's when they ride it or no companion does.
function ownerOf(where, people, query) {
    const riders = ridersIn(where, partyNames(query));
    let persona = '';
    try { persona = String(query('persona.name') ?? '').trim(); } catch { persona = ''; }
    if (riders.some(rider => foldKey(rider) === 'you' || (persona && namesMember(rider, [persona])))) return 'party';
    const companion = riders.map(rider => people.find(person => namesMember(rider, [person.name]))).find(Boolean);
    return companion ? String(companion.id) : 'party';
}

/** `[{ key, name, carry, where, owner, place }]` for every mount row (`key`: its row's key under /domains/scene/mounts, what a stack's `on` holds), in story order: `place` null while it is with the party (`owner` 'party' or a companion's ID), else where it is stabled. `people`: `[{ id, name }]`; `known`: the places the Bag has. */
export function storyMountsOf(state, tools, env, { people = [], known = [] } = {}) {
    const held = state?.domains?.scene?.mounts;
    if (!held || !Object.keys(held).length) return [];
    const rows = mountRowsOf(tools).filter(row => typeof row?.name === 'string' && row.name.trim() !== '');
    const keys = Object.entries(held).filter(([, row]) => row && typeof row === 'object' && !Array.isArray(row) && typeof row.name === 'string' && row.name.trim() !== '').map(([key]) => key);
    if (!rows.length) return [];
    const { animals } = readerLoad(state, tools, env);
    const query = (name, args) => tools?.query?.(name, args);
    const places = [...known];
    return rows.map((row, n) => {
        const where = String(row.where ?? '');
        const withParty = animals[n].withParty;
        return { key: keys[n], name: row.name, carry: animals[n].carry, where, owner: withParty ? ownerOf(where, people, query) : 'party', place: withParty ? null : placeOf(where, places) };
    });
}

/** The `where` that stables a mount at `place`: the place's name, with "stabled at" when the name alone would read as travelling ("Travellers' Rest"). */
export function stabledAt(place) {
    const where = travelsWith(place, '', []) ? `stabled at ${place}` : String(place);
    return Array.from(where).slice(0, MAX_WHERE).join('');
}
