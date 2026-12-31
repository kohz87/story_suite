// Atlas visit, edit, and focus commands.

import { parseLocation } from '../../places.js';
import {
    MAX_ABOUT, MAX_NAME, PACK_NODE, STORY_ABOUT, cleanAbout, cleanName, cleanWord, findPlace, isRecord, keyOf, revOf,
} from '../domain.js';
import { parentOf, settlePlace, tidyPlaces } from '../parent.js';
import { packPlace, packWorld, worldOf } from '../world.js';
import { packRegions, regionReader } from '../region-key.js';
import { MAX_PLACES } from './limits.js';
import { ensurePlace } from './places.js';
import { asText, isFineWay, queryOf } from './shared-helpers.js';
import { MAX_TOLD, tellPlace } from './told-place.js';
import { inMetric } from './told-distance.js';import { inOpen, wrongRegions } from '../spot-region.js';

/** `atlas.visit { name, kind?, region?, about?, at? }`: the story is at this place (`at`: where a new one lies, "12 km north of Place"). */
export function visit(ctx, payload = {}) {
    if (!isRecord(payload) || typeof payload.name !== 'string') return ctx.fail('INVALID', 'Say which place: { name }.');
    const location = parseLocation(payload.name);
    const name = cleanName(location.name);
    if (!keyOf(name)) return ctx.fail('INVALID', 'The place has no name.');
    const atlas = ctx.draft('atlas');
    const pack = packWorld(queryOf(ctx));
    const { place, created, changed } = ensurePlace(atlas, ctx, pack, name, {
        discovered: true,
        region: cleanWord(payload.region),
        kind: cleanWord(payload.kind, { lower: true }),
        coords: location.coords,
        about: location.spot ? '' : cleanAbout(payload.about, STORY_ABOUT),   // (a spot's line, "Auvoth · Guild Hall", is not its town's)
    });
    // `parents`: the visit is from a reader that saves a place's parent and coordinates (beforeGenerate sends it); a visit recorded
    // before that has none, so a Re-read keeps the atlas it made. `near` (18 Dec): a place with no parent goes beside the previous place
    // before the middle of its region; a visit recorded without it keeps the old order.
    // `atlas.here` is where it went last (a return to a place already on the map is sent for that alone), its place's point the one beside.
    const near = payload.near === true ? regionReader(packRegions(queryOf(ctx))).key : null;
    const from = near && atlas.here !== place.id ? atlas.here : undefined;
    // `at`, for a place with no point and no pack's: one outside any town is put there before the guess is made; one in a town gets its parent and
    // region first, then the told point in place of the guess. Words that cannot be used leave the guess, without a word (told-place.js).
    // `fine` (31 Dec): a way between two of the eight ("south-southwest") is read; a visit recorded without it passed such words over.
    const told = !location.spot && typeof payload.at === 'string' && (payload.fine === true || !isFineWay(inMetric(payload.at))) && place.x === undefined && !packPlace(pack, place.name) ? payload.at : '';
    const world = told ? worldOf(atlas, pack) : null;
    // `open` (29 Dec): a spot named under its region ("Saltreach / Reed-Weir Crossing") is in no town, so it may lie 95 km from the last one; a visit recorded without it keeps the 20 km.
    const open = Boolean(told) && payload.open === true && !place.parent && inOpen(world, place, queryOf(ctx));
    // `exact` (30 Dec): the story's km are as travelled, a guessed spot lies in its town, and a region's name makes no town; a visit recorded without it keeps the old readings.
    const exact = payload.exact === true;
    const inTown = told && !open && Boolean(place.parent || parentOf(place.name, { find: ref => { const found = world.find(ref); return found?.id === place.id ? null : found; } }));
    const put = told && !inTown && !tellPlace(ctx, atlas, pack, place, told, { open, road: exact });
    const loose = open || (exact && !place.parent && place.x === undefined && !packPlace(pack, place.name) && inOpen(world ?? worldOf(atlas, pack), place, queryOf(ctx)));
    const settled = payload.parents === true && settlePlace(atlas, ctx, pack, place, { ensure: ensurePlace, canMake: Object.keys(atlas.places).length < MAX_PLACES, near, from, exact, open: exact && loose, road: isRecord(payload.road) ? payload.road : null });
    if (inTown && place.parent && place.x !== undefined) tellPlace(ctx, atlas, pack, place, told, { road: exact });
    if (near) atlas.here = place.id;
    // `regions` (29 Dec): the places saved under a region they do not lie in are put right; a visit recorded without it leaves them. A place put where its words say has its own looked at too.
    if (payload.regions === true || payload.open === true) {
        for (const { id, region } of wrongRegions(atlas, pack, queryOf(ctx))) if (payload.regions === true || id === place.id) Object.assign(atlas.places[id], { region });
    }
    return { summary: changed || settled || put ? `${place.name} is on the map.` : '', narrate: false, data: { place: place.id, created } };
}

const EDIT_FIELDS = ['place', 'name', 'x', 'y', 'layer', 'region', 'kind', 'about', 'at', 'tidy'];

// `atlas.edit { tidy: true }` ("Tidy the map"): saved coordinates for the visited places that have none, as one reader action.
function tidy(ctx, atlas) {
    const count = tidyPlaces(atlas, ctx, packWorld(queryOf(ctx)), { ensure: ensurePlace, canMake: Object.keys(atlas.places).length < MAX_PLACES });
    if (!count) return ctx.fail('INVALID', 'None of the places without coordinates can be placed yet.');
    return { summary: `${count} ${count === 1 ? 'place' : 'places'} placed on the map.`, narrate: false, data: { tidied: count } };
}

/**
 * `atlas.edit { place, name?, x?, y?, layer?, region?, kind?, about?, at? }`: the reader's corrections (an empty `about` goes back to the pack's note;
 * `at`, "300 m east of Lockhead", moves the place there and, as x and y do, wins over a pack's point; an empty one changes nothing).
 */
export function edit(ctx, payload = {}) {
    if (!isRecord(payload)) return ctx.fail('INVALID', 'Say which place to change: { place, … }.');
    const unknown = Object.keys(payload).filter(key => !EDIT_FIELDS.includes(key));
    if (unknown.length) return ctx.fail('INVALID', `The map cannot change ${unknown.join(', ')}.`);
    const atlas = ctx.draft('atlas');
    if (payload.tidy === true && Object.keys(payload).length === 1) return tidy(ctx, atlas);
    let ref = payload.place;
    let found = findPlace(atlas, ref);
    // A pack place picked on the map: the reader's change makes it the atlas's.
    const pack = packWorld(queryOf(ctx));
    if (!found && typeof ref === 'string' && ref.startsWith(PACK_NODE)) ref = ref.slice(PACK_NODE.length);
    const fromPack = !found ? worldOf(atlas, pack).find(ref) : null;
    // (shown on the map before the next message saves it: next-visit.js NEW_PLACE)
    if (!found && !fromPack && typeof ref === 'string' && ref.startsWith('new:')) return ctx.fail('NOT_FOUND', 'This place is new: it can be changed once your next message has put it on the map.');
    if (!found && !fromPack) return ctx.fail('NOT_FOUND', `There is no place "${asText(payload.place)}" on the map.`);
    const changes = [];
    const fields = {};
    if (payload.name !== undefined) {
        const name = cleanName(asText(payload.name));
        if (!keyOf(name)) return ctx.fail('INVALID', 'A place needs a name.');
        if (asText(payload.name).trim().length > MAX_NAME) return ctx.fail('INVALID', `A name has at most ${MAX_NAME} characters.`);
        fields.name = name;
    }
    for (const field of ['layer', 'region', 'kind']) {
        if (payload[field] === undefined) continue;
        if (typeof payload[field] !== 'string') return ctx.fail('INVALID', `The ${field} must be text.`);
        fields[field] = cleanWord(payload[field], { lower: field === 'kind' });
    }
    if (payload.about !== undefined) {
        if (typeof payload.about !== 'string') return ctx.fail('INVALID', 'What the place is must be text.');
        if (payload.about.trim().length > MAX_ABOUT) return ctx.fail('INVALID', `What the place is has at most ${MAX_ABOUT} characters.`);
        fields.about = cleanAbout(payload.about);
    }
    if (payload.at !== undefined && typeof payload.at !== 'string') return ctx.fail('INVALID', 'Where the place lies must be text.');
    const at = (payload.at ?? '').trim();
    if (at.length > MAX_TOLD) return ctx.fail('INVALID', `Where the place lies has at most ${MAX_TOLD} characters.`);
    const hasX = payload.x !== undefined;
    const hasY = payload.y !== undefined;
    if (hasX !== hasY) return ctx.fail('INVALID', 'Give both coordinates, x and y (or both empty to clear them).');
    if (hasX && !((payload.x === null && payload.y === null) || [payload.x, payload.y].every(value => typeof value === 'number' && Number.isFinite(value)))) {
        return ctx.fail('INVALID', 'Coordinates are two numbers (or both empty to clear them).');
    }
    if (hasX && at) return ctx.fail('INVALID', 'Give coordinates or where the place lies, not both.');
    if (!Object.keys(fields).length && !hasX && !at) return ctx.fail('INVALID', 'Nothing to change.');

    const place = found ? atlas.places[found.id] : ensurePlace(atlas, ctx, pack, fromPack.name, { discovered: false }).place;
    if (fields.name !== undefined && fields.name !== place.name) {
        const key = keyOf(fields.name);
        const owner = worldOf(atlas, pack).find(fields.name);
        if (owner && owner.id !== place.id) return ctx.fail('REFUSED', `There is already a place called ${owner.name}.`);
        changes.push(`now called ${fields.name}`);
        place.name = fields.name;
        atlas.keys[key] = place.id;   // the old name stays an alias
    }
    for (const field of ['layer', 'region', 'kind']) {
        if (fields[field] === undefined) continue;
        if (field === 'region') {
            if (fields[field]) place.regionBy = 'reader';
            else delete place.regionBy;   // cleared: the pack's region applies again
        }
        if (fields[field] === place[field]) continue;
        place[field] = fields[field];
        changes.push(fields[field] ? `${field} ${fields[field]}` : `no ${field}`);
    }
    if (fields.about !== undefined) place.aboutBy = 'reader';
    if (fields.about !== undefined && fields.about !== (place.about ?? '')) {
        if (fields.about) place.about = fields.about;
        else delete place.about;
        changes.push(fields.about ? 'described anew' : 'no description of its own');
    }
    if (at) {
        const why = tellPlace(ctx, atlas, pack, place, at, { reader: true, open: inOpen(worldOf(atlas, pack), place, queryOf(ctx)) });
        if (why) return ctx.fail('REFUSED', why);
        changes.push(`now ${place.told}`);
    }
    if (hasX) {
        delete place.off;
        delete place.told;
        if (payload.x === null) {
            if (place.x !== undefined) changes.push('no coordinates');
            delete place.x;
            delete place.y;
            delete place.auto;
        } else {
            const x = Math.round(payload.x);
            const y = Math.round(payload.y);
            if (place.x !== x || place.y !== y) changes.push(`at ${x}, ${y}`);
            Object.assign(place, { x, y });
            delete place.auto;   // the reader's point: a pack's no longer wins over it
        }
    }
    place.rev = revOf(ctx);
    return { summary: changes.length ? `${place.name}: ${changes.join(', ')}.` : '', narrate: false, data: { place: place.id } };
}

/**
 * `atlas.focus { node }`: marks the place picked on the map for the screen. `node: null` clears
 * it; a node that is not on the map changes nothing (no error: a click never fails).
 */
export function focus(ctx, payload = {}) {
    const atlas = ctx.draft('atlas');
    const node = isRecord(payload) ? payload.node : undefined;
    if (node === null) {
        atlas.focus = null;
        return { summary: '', narrate: false, data: { node: null } };
    }
    const place = typeof node === 'string' ? worldOf(atlas, packWorld(queryOf(ctx))).find(node) : null;
    if (!place || place.id !== node) return { summary: '', narrate: false, data: { node: atlas.focus } };
    atlas.focus = place.id;
    return { summary: '', narrate: false, data: { node: place.id } };
}
