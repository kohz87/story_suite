// Story Director v2, atlas part: the world as the map and the travel maths see it (pure).
//
// Two sources, joined by name key: the chat's own atlas (places the story went to or named,
// routes it wrote, the reader's corrections) and the enabled packs' `places` and `routes`
// (Story Block's query `packs.content`, optional: without it the atlas is the story's alone).
// A pack place the atlas lacks is known but undiscovered; once the story goes there it is the
// atlas's, with the pack's data filling what the story left out. Coordinates: the atlas's own
// (a reader's correction, or the story's for a place no pack knows) win, then the pack's; coordinates the map placed itself (`auto`,
// parent.js) give way to the pack's, and a child's follow its live parent (the parent's point plus the child's told or fixed offset).

import { isDeepFrozen } from '../../../core/ops/freeze.js';
import { beastReader } from './beasts.js';
import { boatOnly } from './bank-road.js';
import { followTold } from './told-from.js';
import { tradeReader } from './trade.js';
import { PACK_NODE, childOffset, cleanName, cleanWord, isRecord, keyOf, orderedPlaces, orderedRoutes, round3 } from './domain.js';

const round6 = value => Math.round(value * 1e6) / 1e6;
const finite = value => (typeof value === 'number' && Number.isFinite(value) ? value : null);
// Names once each by key, without `own` (the place's own name key).
const byKeyOnce = (names, own) => {
    const seen = new Set([own]);
    return names.filter(name => {
        const key = keyOf(name);
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
    });
};
/** A pack place's content definition id as Story Block normalizes it: `pack.<id>/<slug>`. */
const DEFINITION_ID = /^pack\.[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
// What a pack says a place is and what it is like, for the reader's map only (read live, never saved in the atlas).
const aboutOf = entry => ({
    note: typeof entry.note === 'string' ? entry.note.trim() : '',
    tags: (Array.isArray(entry.tags) ? entry.tags : []).filter(tag => typeof tag === 'string' && tag.trim()),
    // (worked out when the pack's world is built: trade.js, beasts.js)
    ...(entry.trade ? { trade: entry.trade } : {}),
    ...(entry.beasts ? { beasts: entry.beasts } : {}),
});
const positive = value => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null);

/**
 * The enabled packs' places and routes through `query` (ctx.query, tools.query or view.query):
 * `{ places: [{ key, name, definition, region, kind, layer, x, y, aliases, aliasNames, hidden, note, tags, trade? }], routes: [{ from, to, kind, km, hours }], candidates }`.
 * `definition`: Story Block's content id of the place (`pack.<id>/<slug>`), null when the pack gave none; `candidates`: every pack place that
 * has one, before names are made unique (`[{ id, key, name, region, aliases: [keys] }]`), which canonical resolution reads.
 * `aliases` are name keys, `aliasNames` the same names as written (for search). `hidden`: the pack
 * marks the place `hidden: true` or `secret: true`, so the map keeps it off until the story goes
 * there (Story Block's pack format has no such field yet; a pack that gives one is respected).
 * A missing query, or one that throws, gives an empty pack world.
 */
export function packWorld(query) {
    // `readable`: whether the packs could be asked at all (a missing or throwing query is no answer; an installed-pack list that is empty is one).
    let readable = typeof query === 'function';
    const read = (kind, needed = true) => {
        if (typeof query !== 'function') return [];
        try {
            const out = query('packs.content', { kind });
            return Array.isArray(out) ? out : [];
        } catch {
            if (needed) readable = false;
            return [];
        }
    };
    const rawPlaces = read('places');
    const rawRoutes = read('routes');
    // What its regions make and lack and what lives there, and which kinds of place are settlements (trade.js).
    const rawTrade = [read('regions', false), read('placeKinds', false)];
    // The packs answer with fresh copies each time, so what they gave is compared by content: the same content gives the world built
    // before (one slot; a pack installed, switched or changed gives other content and so a new build).
    if (!readable) return buildPackWorld(rawPlaces, rawRoutes, rawTrade, false);
    if (!(lastPackWorld && sameJson(lastPackWorld.raw, [rawPlaces, rawRoutes, rawTrade]))) lastPackWorld = { raw: [rawPlaces, rawRoutes, rawTrade], world: buildPackWorld(rawPlaces, rawRoutes, rawTrade, true) };
    return { ...lastPackWorld.world };
}

// Whether two answers of the packs hold the same (JSON values, key order too): a walk with no text made, and an early stop at the first difference.
function sameJson(a, b) {
    if (a === b) return true;
    if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null || Array.isArray(a) !== Array.isArray(b)) return Number.isNaN(a) && Number.isNaN(b);
    const keys = Object.keys(a);
    const other = Object.keys(b);
    if (keys.length !== other.length) return false;
    for (let i = 0; i < keys.length; i++) if (keys[i] !== other[i] || !sameJson(a[keys[i]], b[keys[i]])) return false;
    return true;
}

let lastPackWorld = null;

function buildPackWorld(rawPlaces, rawRoutes, rawTrade, readable) {
    const trade = tradeReader(...rawTrade);
    const beasts = beastReader(rawTrade[0]);
    const livesOf = entry => ({ trade: trade(entry), beasts: beasts(entry) });
    const places = [];
    const candidates = [];
    const seen = new Set();
    for (const entry of rawPlaces) {
        if (!isRecord(entry) || typeof entry.name !== 'string') continue;
        const name = cleanName(entry.name);
        const key = keyOf(name);
        // Every pack's place is a canonical candidate before names are made unique (contract P24: two packs sharing a name are two places).
        if (key && typeof entry.id === 'string' && DEFINITION_ID.test(entry.id)) {
            candidates.push({ id: entry.id, key, name, region: cleanWord(entry.region), aliases: (Array.isArray(entry.aliases) ? entry.aliases : []).map(cleanName).map(keyOf).filter(alias => alias && alias !== key) });
        }
        if (!key || seen.has(key)) continue;
        seen.add(key);
        const x = finite(entry.x);
        const y = finite(entry.y);
        const aliasNames = (Array.isArray(entry.aliases) ? entry.aliases : []).map(cleanName).filter(alias => keyOf(alias) && keyOf(alias) !== key);
        places.push({
            key,
            name,
            definition: typeof entry.id === 'string' && DEFINITION_ID.test(entry.id) ? entry.id : null,
            region: cleanWord(entry.region),
            kind: cleanWord(entry.kind, { lower: true }),
            layer: cleanWord(entry.layer ?? entry.plane),
            x: x !== null && y !== null ? x : null,
            y: x !== null && y !== null ? y : null,
            aliases: aliasNames.map(keyOf),
            aliasNames,
            hidden: entry.hidden === true || entry.secret === true,
            ...aboutOf({ ...entry, ...livesOf(entry) }),
        });
    }
    const routes = [];
    for (const entry of rawRoutes) {
        if (!isRecord(entry)) continue;
        const from = cleanName(entry.from);
        const to = cleanName(entry.to);
        if (!keyOf(from) || !keyOf(to) || keyOf(from) === keyOf(to)) continue;
        routes.push({ from, to, kind: cleanWord(entry.kind, { lower: true }), km: positive(entry.km), hours: positive(entry.hours), ...(boatOnly(entry) ? { boatOnly: true } : {}) });
    }
    return { places, routes, candidates, readable, livesOf };
}

/**
 * The joined world: `{ places, routes, find(ref) }`. A place:
 * `{ id, key, name, region, kind, layer, x, y, parent (the atlas id it sits in, or null), discovered, source: 'atlas' | 'pack', atlasId, aliases, hidden, note, tags }`
 * (`id` is the atlas id, or `pack:<key>` for a pack place the atlas lacks). A route:
 * `{ id, from, to, kind, hours, km, source }` between place ids (`hours` from the story or the
 * pack, `km` from the pack; null when not given; `boatOnly: true` when the pack's words say no road runs beside the water, bank-road.js). `find` takes an id, a node id, a name or an alias.
 * `aliases`: the other names the place goes by (the pack's as written, the atlas's as keys).
 * `note`, `tags`: what the place is: the line saved with it (`about`, the narrator's or the reader's), else the pack's note; and the pack's tags ('' and [] for none). `trade`: `{ makes, lacks }` where the pack gives a market (trade.js), `beasts`: the names of what lives there (beasts.js), `storyMade`: no pack has it.
 * `guessed`: its point is only the map's guess (or told from one); `told`: the words that say where it lies.
 * `map`: the reader's map settings; with them a spot told from a ward of its town lies by where that ward is now and has `toldFrom`, the ward's id
 * (told-from.js); without them it lies at its saved point.
 * `hidden`: a pack's hidden or secret place the story has not reached; maps and search leave it out.
 * The state's own atlas (frozen) gives the same joined world each time it is asked with the same packs, so every question about one reply
 * builds it once; it is frozen. A command's working copy is joined afresh on every ask.
 */
export function worldOf(atlas, pack = { places: [], routes: [] }, map = null) {
    const world = savedWorld(atlas, pack);
    return map ? followTold(world, atlas, map) : world;
}

function savedWorld(atlas, pack) {
    if (!isDeepFrozen(atlas) || !atlas || !Array.isArray(pack.places)) return joinWorld(atlas, pack);
    let last = joined.get(atlas);
    if (!last || last.places !== pack.places || last.routes !== pack.routes || last.livesOf !== pack.livesOf) {
        last = { places: pack.places, routes: pack.routes, livesOf: pack.livesOf, world: frozenWorld(joinWorld(atlas, pack)) };
        joined.set(atlas, last);
    }
    return last.world;
}

// The state's atlas → the packs it was last joined with and the world they gave.
const joined = new WeakMap();

function frozenWorld(world) {
    for (const row of [...world.places, ...world.routes]) Object.freeze(row);
    for (const place of world.places) { Object.freeze(place.aliases); Object.freeze(place.tags); }
    Object.freeze(world.places);
    Object.freeze(world.routes);
    return Object.freeze(world);
}

function joinWorld(atlas, pack) {
    // Each place's saved names, in the order they were saved.
    const namesOf = new Map();
    for (const [alias, id] of Object.entries(atlas?.keys ?? {})) namesOf.set(id, [...(namesOf.get(id) ?? []), alias]);
    const packByKey = new Map();
    for (const place of pack.places ?? []) {
        packByKey.set(place.key, place);
        for (const alias of place.aliases ?? []) if (!packByKey.has(alias)) packByKey.set(alias, place);
    }
    const places = [];
    const packed = new Set();
    const byId = new Map();
    const byKey = new Map();
    const usedPack = new Set();
    for (const own of orderedPlaces(atlas)) {
        const key = keyOf(own.name);
        const from = packByKey.get(key) ?? (namesOf.get(own.id) ?? []).map(alias => packByKey.get(alias)).find(Boolean) ?? null;
        if (from) usedPack.add(from.key);
        // Placed by the map (`auto`) and the pack has a point: the pack's wins.
        if (own.auto && from?.x !== null && from?.x !== undefined && own.x !== undefined) packed.add(own.id);
        const hasOwn = own.x !== undefined && own.y !== undefined && !(own.auto && from?.x !== null && from?.x !== undefined);
        const place = {
            id: own.id,
            key,
            name: own.name,
            region: own.region || from?.region || '',
            kind: own.kind || from?.kind || '',
            layer: own.layer || from?.layer || '',
            x: hasOwn ? own.x : from?.x ?? null,
            y: hasOwn ? own.y : from?.y ?? null,
            parent: own.parent ?? null,
            discovered: own.discovered,
            source: 'atlas',
            atlasId: own.id,
            aliases: byKeyOnce([...(from?.aliasNames ?? []), from?.name ?? '', ...(namesOf.get(own.id) ?? [])], key),
            hidden: Boolean(from?.hidden) && !own.discovered,
            // (a town the story made has its region's market, a wood its beasts; a pack's place keeps the pack's, whatever kind the story calls it)
            ...aboutOf(from ?? pack.livesOf?.({ kind: own.kind, region: own.region, made: true }) ?? {}),
            ...(own.about ? { note: own.about } : {}),
            ...(from ? {} : { storyMade: true }),
            ...(own.auto && hasOwn ? { guessed: true } : {}),
            ...(own.told ? { told: own.told } : {}),
        };
        places.push(place);
        byId.set(place.id, place);
    }
    // A child told from a place, or auto-placed, sits by its live parent (the parent's point may be a pack's): parents first, a chain of three at most.
    const done = new Set();
    const follow = (place, depth = 0) => {
        const own = atlas.places[place.id];
        const up = (own?.auto || own?.off) && own.parent ? byId.get(own.parent) : null;
        if (!up || up.id === place.id || depth > 3 || packed.has(place.id) || done.has(place.id)) return;
        done.add(place.id);
        follow(up, depth + 1);
        if (up.x === null || up.y === null) return;
        if (own.off) {
            Object.assign(place, { x: round6(up.x + own.off.dx), y: round6(up.y + own.off.dy) });
            return;
        }
        // The offset comes from the name the place was first saved under (a rename keeps it as an alias), so a rename never moves the point.
        const { dx, dy } = childOffset(namesOf.get(place.id)?.[0] ?? place.key);
        Object.assign(place, { x: round3(up.x + dx), y: round3(up.y + dy) });
    };
    for (const place of places) follow(place);
    for (const [alias, id] of Object.entries(atlas?.keys ?? {})) if (byId.has(id)) byKey.set(alias, byId.get(id));
    // The pack's other names find the atlas's place too ("the quay" for Inspection Quay).
    for (const place of places) for (const alias of place.aliases) if (!byKey.has(keyOf(alias))) byKey.set(keyOf(alias), place);
    for (const from of pack.places ?? []) {
        if (usedPack.has(from.key) || byKey.has(from.key)) continue;
        const place = { id: `${PACK_NODE}${from.key}`, key: from.key, name: from.name, region: from.region, kind: from.kind, layer: from.layer, x: from.x, y: from.y, discovered: false, parent: null, source: 'pack', atlasId: null, aliases: [...(from.aliasNames ?? [])], hidden: Boolean(from.hidden), ...aboutOf(from) };
        places.push(place);
        byId.set(place.id, place);
        byKey.set(from.key, place);
        for (const alias of from.aliases) if (!byKey.has(alias)) byKey.set(alias, place);
    }
    const find = ref => {
        if (ref === null || ref === undefined) return null;
        const text = String(ref);
        return byId.get(text) ?? byKey.get(keyOf(text)) ?? null;
    };

    const routes = [];
    const seen = new Set();
    const add = (route, a, b) => {
        if (!a || !b || a.id === b.id) return;
        const pair = [a.id, b.id].sort().join('\u0000');
        if (seen.has(`${pair}\u0000${route.kind}`)) return;
        seen.add(`${pair}\u0000${route.kind}`);
        routes.push({ ...route, from: a.id, to: b.id });
    };
    // A pack's route wins over the story's of the same kind between the same places (v1: the
    // pack is the reader's map, the story's figures drift).
    (pack.routes ?? []).forEach((route, index) => {
        add({ id: `pack:route:${index}`, kind: route.kind, hours: route.hours, km: route.km, source: 'pack', ...(route.boatOnly ? { boatOnly: true } : {}) }, find(route.from), find(route.to));
    });
    for (const own of orderedRoutes(atlas)) {
        const hours = own.days === undefined && own.hours === undefined ? null : (own.days ?? 0) * 24 + (own.hours ?? 0);
        add({ id: own.id, kind: own.kind, hours, km: null, source: 'atlas' }, byId.get(own.from), byId.get(own.to));
    }
    return { places, routes, find };
}

/** The pack's place for a name (by key or alias), or null: what a new atlas place copies. */
export function packPlace(pack, name) {
    const key = keyOf(name);
    if (!key) return null;
    return (pack?.places ?? []).find(place => place.key === key) ?? (pack?.places ?? []).find(place => place.aliases.includes(key)) ?? null;
}
