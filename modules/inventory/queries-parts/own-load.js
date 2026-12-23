// What `items.carry` answers from Story Block's own rules (H22, Bag v4): the reader's own load against their limit, their base plus the
// carriers they have (../load-people.js) plus the scene's mounts and carts that travel with them (../load-animals.js: the mounts a chat had
// before Bag v4 are the reader's), or whether more fits it. A carry module that answers `items.carry` takes this answer's place.

import { isPlainObject } from '../../scene/domains/common.js';
import { partyNames } from '../gear/carry-parts/party-names.js';
import { weightFor } from '../gear.js';
import { personLoad } from '../load-people.js';
import { loadLimitOf } from '../load-limit.js';
import { animalsOf, animalsCarry } from '../load-animals.js';
import { atLimit } from '../gear/carry-parts/load.js';
import { standsOf, standOf } from '../mount-load.js';
import { knownSpots } from '../known-spots.js';
import { mountOwnerOf } from '../mount-owner.js';
import { membersOf } from '../validate-parts/party.js';
import { skillRooms } from '../skill-room.js';

// The scene's mount rows, as the (feature-gated) `mounts.list` query gives them: none while Mounts is off.
export const mountRowsOf = tools => { try { const rows = tools?.query?.('mounts.list'); return Array.isArray(rows) ? rows : []; } catch { return []; } };

/**
 * The reader's load picture: `{ on: true, load, fixed, base, carriers, animals, capacity, encumbered }`. `fixed` (= `base`) is the reader's
 * base limit (the chat's own number, else the `loadLimit` setting `env.settings()` gives); `carriers` what each of their carriers adds;
 * `animals` the scene's mounts and carts (load-animals.js), those with the party adding theirs. A mount whose `where` names a member of the
 * party travels with them; `how.stored` (a story line) leaves the live persona name out of those names, `how.riders: false` all of them.
 * `how.legacy` (a story line of a reply made before Bag v4) reads the limit as it was then: the load setting plus the travelling mounts.
 * Each animal has `owner` (mount-owner.js, owner 15 Dec): 'party', a companion's ID when its `where` names them as rider or leader, null when
 * stabled. Only the reader's add to `capacity`, and what is loaded on a companion's is not the reader's load: `heldBy` maps each such stack
 * to that companion. `how.mountOwners: false` (a story line of a reply without the `mountOwners` mark) reads every mount with the party as the reader's.
 * `how.mountPlaces: false` (one without the `mountPlace` mark) reads a mount's place from its words alone, not from the places the story knows.
 * `how.mountCuts: false` (one without the `mountWhole` mark) reads a `where` cut inside the scene's place's name as another place.
 * `how.skillRoom: false` (one without the `skillRoom` mark) gives a container called as a skill its own carry; `how.rooms`: the `skills.rooms` rows to use instead of the present ones.
 */
export function readerLoad(state, tools, env, how = {}) {
    const query = (name, args) => tools?.query?.(name, args);
    let settings = {};
    try { settings = env?.settings?.() ?? {}; } catch { settings = {}; }
    // (no mount rows held: `mounts.list` could only say none, so it is not asked: every item line asks for the load)
    const held = state?.domains?.scene?.mounts;
    const rows = held && typeof held === 'object' && Object.keys(held).length ? mountRowsOf(tools) : [];
    const crew = how.riders === false || !rows.length ? [] : partyNames(query, { persona: how.stored !== true });
    const split = how.mountOwners !== false && how.legacy !== true && rows.length > 0;
    // (the owner is read from the names held in the chat only, as the Bag reads it, so the live persona name never changes it)
    const who = split ? { party: partyNames(query, { persona: false }), people: membersOf(query, { withAway: true }) } : null;
    const ownerOf = where => (who ? mountOwnerOf(where, who) : 'party');
    const spots = rows.length && how.mountPlaces !== false && how.legacy !== true ? { ...knownSpots(state.domains, query), ...(how.mountCuts === false ? { cuts: false } : {}) } : null;
    const animals = animalsOf(rows, { place: state?.domains?.scene?.place?.name ?? '', crew, spots }).map(animal => ({ ...animal, owner: animal.withParty ? ownerOf(animal.where) : null }));
    // (a stabled mount's load is at its place: what is on it weighs nothing on the reader)
    const inv = state?.domains?.inventory;
    const stands = Object.values(inv?.stacks ?? {}).some(stack => typeof stack?.on === 'string') ? standsOf(state, query, how.stored === true, spots) : null;
    const heldBy = {};
    const owners = new Map();   // (a mount's owner is read once, however much is on it)
    for (const stack of stands && who ? Object.values(inv?.stacks ?? {}) : []) {
        const at = standOf(inv, stands, stack);
        if (at?.withParty !== true) continue;
        if (!owners.has(at.key)) owners.set(at.key, ownerOf(held?.[at.key]?.where));
        const owner = owners.get(at.key);
        if (owner !== 'party' && typeof stack?.id === 'string') heldBy[stack.id] = owner;
    }
    const away = stands ? stack => standOf(inv, stands, stack)?.withParty === false || heldBy[stack.id] !== undefined : null;
    const picture = personLoad(inv, 'party', { fixed: settings.loadLimit, away, roomFor: how.skillRoom === false ? null : skillRooms(query, Array.isArray(how.rooms) ? how.rooms : null) });
    if (how.legacy === true) {
        const fixed = loadLimitOf(settings.loadLimit);
        const capacity = fixed + animalsCarry(animals);
        return { on: true, load: picture.load, fixed, base: fixed, carriers: [], animals, capacity, encumbered: atLimit(picture.load, capacity) };
    }
    const capacity = picture.limit + animalsCarry(animals.filter(animal => animal.owner === 'party'));
    return { on: true, load: picture.load, fixed: picture.base, base: picture.base, carriers: picture.carriers, animals, heldBy, capacity, encumbered: atLimit(picture.load, capacity) };
}

/** Whether `weight` more fits the reader's picture: { ok: true } or { ok: false, message } (the Bag's refusal). Nothing weighs 0 and always fits. */
function fitsLoad(picture, weight) {
    if (!(weight > 0)) return { ok: true };
    if (picture.load + weight <= picture.capacity) return { ok: true };
    return { ok: false, message: `You cannot carry that: ${picture.load} of ${picture.capacity} carried.` };
}

// What `add` ([{ defId, qty }]) weighs: each def's weight × count; a def not held yet weighs 1 a unit.
const weightOf = (add, defs) => (Array.isArray(add) ? add : []).reduce((sum, entry) => {
    const qty = Number.isSafeInteger(entry?.qty) && entry.qty > 0 ? entry.qty : 0;
    return sum + (isPlainObject(defs?.[entry?.defId]) ? weightFor(defs[entry.defId]) * qty : qty);
}, 0);

/** `items.carry { owner?, add?, stored?, riders?, legacy?, skillRoom?, mountPlaces?, mountCuts?, rooms? }`: the picture, or with `add` whether it fits ({ ok } | { ok: false, message }); only the reader's own takes are held to it. */
export function loadAnswer(state, args, tools, env) {
    const picture = readerLoad(state, tools, env, args ?? {});
    if (!Array.isArray(args?.add)) return picture;
    if (typeof args.owner === 'string' && args.owner !== 'party') return { ok: true };
    return fitsLoad(picture, weightOf(args.add, state?.domains?.inventory?.defs));
}
