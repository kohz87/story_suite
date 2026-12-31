// Story Director v2, atlas part: queries and the beforeGenerate hook (pure).
//
// Queries read the head state and, through `tools.query` (MODULES §F3), the enabled packs'
// places and routes; they never see settings, so a trip estimated from coordinates uses v1's
// default map (one km a unit, roads winding ×1.25) unless `map` is given in the args. The tail
// (note.js) uses the reader's map settings.

import { mapSettings, parseLocation } from '../places.js';
import { STORY_ABOUT, cleanAbout, findPlace, keyOf } from './domain.js';
import { ensurePlace } from './capture.js';
import { afterVisit } from './next-visit.js';
import { courierDays } from './courier.js';
import { anchorOf, lastMapPlaceOf, packRegions } from './anchor.js';
import { atlasView, mapProps } from './map.js';
import { scenePlace } from './note.js';
import { parentOf, placeLine, tidyPlaces } from './parent.js';
import { bankRoadName } from './bank-road.js';
import { roadStop } from './road-stop.js';
import { regionFor, wrongRegions } from './spot-region.js';
import { travelTime } from './travel.js';
import { scaledMap } from './where.js';
import { packPlace, packWorld, worldOf } from './world.js';

const toolsQuery = tools => (typeof tools?.query === 'function' ? (name, args) => tools.query(name, args) : null);
const worldFrom = (state, tools) => worldOf(state?.domains?.atlas ?? { places: {}, routes: {}, keys: {}, focus: null }, packWorld(toolsQuery(tools)), mapOf(tools));
// The map and its "you are here", `{ world, here }`: the scene's place, else the town its name puts it in ("Mardle's Switch / Wagon-Shed"). A new
// place goes on the map only when the next reply starts (beforeGenerate's atlas.visit), and the map should not lose the reader until then: one
// in no town the map knows (a copse off the road) is shown where that visit will put it (next-visit.js), and nothing is stored.
function mapAt(state, tools) {
    const world = worldFrom(state, tools);
    const query = toolsQuery(tools);
    const scene = scenePlace({ state, query });
    const name = scene.name;
    const found = keyOf(name) ? world.find(name) : null;
    if (!keyOf(name) || (found && found.x !== null)) return { world, here: name };
    const town = found ? null : parentOf(name, world)?.parent;
    // (a new spot in a known town is the town until it is saved, unless the story said where in the town it lies)
    if (town && !scene.at) return { world, here: town.id };
    const visit = beforeGenerate({ state, query })?.commands.find(command => command.type === 'atlas.visit');
    const pack = packWorld(query);
    const next = visit ? afterVisit(state.domains.atlas, visit.payload, query, { packs: pack.places, map: mapOf(tools) }) : null;
    return next ? { world: worldOf(next, pack, mapOf(tools)), here: next.here } : { world, here: town?.id ?? name };
}
// The reader's map settings when the host hands the part its settings (module.js), else v1's default.
function mapOf(tools) {
    try {
        return mapSettings((typeof tools?.settings === 'function' ? tools.settings()?.map : null) ?? {});
    } catch {
        return mapSettings({});
    }
}

// The place line of a scene's place name ("Bluewatch — Guild Office"): the town, then the spot; works before the atlas has the place.
function lineOf(world, sceneName) {
    const { name, spot } = parseLocation(sceneName);
    const base = placeLine(world.find(name.trim()) ?? { name }, world);
    return spot ? `${base} · ${spot}` : base;
}

// How many places "Tidy the map" can place: the tidy run on a copy (a made-up id source, nothing kept).
function tidyCount(state, tools) {
    const atlas = state?.domains?.atlas;
    if (!atlas) return 0;
    let turn = 0;
    const ctx = { rev: 0, rng: () => ((turn += 1) * 0.6180339887) % 1 };
    return tidyPlaces(structuredClone(atlas), ctx, packWorld(toolsQuery(tools)), { ensure: ensurePlace });
}

const placeOut = place => ({
    id: place.id, name: place.name, region: place.region, kind: place.kind, layer: place.layer,
    x: place.x, y: place.y, discovered: place.discovered, source: place.source,
});

function routeOut(world, route, { map, from = null } = {}) {
    const name = id => world.find(id)?.name ?? '';
    const trip = travelTime({ places: world.places, routes: [route], find: world.find }, route.from, route.to, { map });
    const out = {
        id: route.id, from: route.from, to: route.to, fromName: name(route.from), toName: name(route.to),
        kind: route.kind, hours: route.hours, km: route.km, source: route.source,
        days: trip?.days ?? null, text: trip?.text ?? '',
    };
    if (from) {
        const other = route.from === from ? route.to : route.from;
        Object.assign(out, { other, otherName: name(other) });
    }
    return out;
}

// The trip from the current place by known routes (travel.js), or null: no current place, the
// place itself, or no chain of routes between them (a straight-line guess is not offered here).
function tripFrom(world, here, place, map) {
    if (!here || here.id === place.id) return null;
    const trip = travelTime(world, here.id, place.id, { map });
    if (!trip || trip.source !== 'routes') return null;
    // (a river gone along on its bank reads "river road", so the words fit the time)
    const kinds = [...new Set(trip.hops.map(id => world.routes.find(route => route.id === id)).map(route => (trip.banks?.includes(route?.id) ? bankRoadName(route) : route?.kind)).filter(Boolean))];
    return { fromId: here.id, fromName: here.name, km: trip.km, days: trip.days, unit: trip.unit, mode: trip.mode, hops: trip.hops.length, by: kinds, text: trip.text };
}

function placeDetail(world, ref, given, hereRef = '') {
    const place = world.find(ref);
    if (!place) return null;
    const map = scaledMap(world, given);
    const here = hereRef ? world.find(hereRef) : null;
    const routes = world.routes.filter(route => route.from === place.id || route.to === place.id).map(route => routeOut(world, route, { map, from: place.id }));
    return { ...placeOut(place), aliases: [...(place.aliases ?? [])], parent: place.parent ?? null, here: Boolean(here && here.id === place.id), trip: tripFrom(world, here, place, map), routes };
}

export const queries = {
    /** The places on the map (the atlas's, then the packs' it has not got): `[{ id, name, region, kind, layer, x, y, discovered, source }]`. */
    'atlas.places': (state, { discovered = null } = {}, tools) => worldFrom(state, tools).places
        .filter(place => !place.hidden && (discovered === null || place.discovered === discovered))
        .map(placeOut),
    /** The known routes, of one place when `place` is given, each with its time (`days`, `text`). */
    'atlas.routes': (state, { place = null, map = null } = {}, tools) => {
        const world = worldFrom(state, tools);
        // (scaled on the whole map: one route alone tells no scale)
        const settings = scaledMap(world, map ?? {});
        if (place === null) return world.routes.map(route => routeOut(world, route, { map: settings }));
        const at = world.find(place);
        return at ? world.routes.filter(route => route.from === at.id || route.to === at.id).map(route => routeOut(world, route, { map: settings, from: at.id })) : [];
    },
    /** Exactly `ss.map`'s props: `{ nodes, edges, layers, current, discovered, kinds }`. */
    'atlas.map': (state, _args, tools) => {
        const { world, here } = mapAt(state, tools);
        return mapProps(world, here, { regions: packRegions(toolsQuery(tools)) });
    },
    /**
     * The atlas Map widget's data (map.js `atlasView`): every place the reader may know of, visited
     * or not, the routes, the layers with places, and the reader's map orientation.
     */
    'atlas.view': (state, _args, tools) => {
        const { world, here } = mapAt(state, tools);
        const view = atlasView(world, here, { map: mapOf(tools), regions: packRegions(toolsQuery(tools)) });
        return view.tidy ? { ...view, tidy: tidyCount(state, tools) } : view;
    },
    /** The place line ("Town · Spot") of a scene's place name, whether or not the atlas has the place yet; '' for no name. */
    'atlas.line': (state, { name = '' } = {}, tools) => (keyOf(parseLocation(name).name) ? lineOf(worldFrom(state, tools), name) : ''),
    /**
     * One place with its routes, by `id` (or node id) or `name`; null when unknown. Also `aliases`, `parent` (the atlas id of the
     * place it sits in as the atlas saved it, parent.js; null for none and for a pack's place), `here` (it is the scene's place) and `trip`: from the scene's place by known routes
     * `{ fromId, fromName, km, days, unit, mode, hops, by, text }`, or null.
     */
    'atlas.place': (state, { id = null, name = null } = {}, tools) => {
        const { world, here } = mapAt(state, tools);
        return placeDetail(world, id ?? name, mapOf(tools), here);
    },
    /**
     * The scene's place as the atlas knows it: `{ id, name, kind, placeKind, region }`: the scene's
     * kind, else the atlas's or the pack's (a `~ place` line that moves the scene may leave the
     * scene's kind empty, or keep the last place's); `line` the place line ("Auvoth · Southern Gatehouse"); `placeKind` the atlas's or the pack's alone; the
     * place's own region over the scene's wider one. Null when the scene is nowhere the atlas or a
     * pack knows.
     */
    'atlas.here': (state, _args, tools) => {
        const scene = scenePlace({ state, query: toolsQuery(tools) });
        const world = worldFrom(state, tools);
        const place = scene.name ? world.find(parseLocation(scene.name).name.trim()) : null;
        if (!place) return null;
        // `placeKind`: the map's own kind for the place, whatever the scene says now.
        return { id: place.id, name: place.name, line: lineOf(world, scene.name), kind: scene.kind || place.kind, placeKind: place.kind, region: place.region || scene.region };
    },
    /** The region a place line should have when the one it was written with is not where it lies (spot-region.js), or '': `{ name, at, region }` as written. */
    'atlas.spotRegion': (state, args, tools) => (state?.domains?.atlas ? regionFor(state.domains.atlas, packWorld(toolsQuery(tools)), toolsQuery(tools), args ?? {}) : ''),
    /** The place picked on the map (`atlas.focus`) with its routes, or null. */
    'atlas.selected': (state, _args, tools) => {
        const focus = state?.domains?.atlas?.focus ?? null;
        if (!focus) return null;
        const world = worldFrom(state, tools);
        return placeDetail(world, world.find(focus) ? focus : focus.replace(/^pack:/, ''), mapSettings({}));
    },
    /** The courier's time between two places over the routes (courier.js): `{ days, km, hops }`, or null when no chain of routes joins them. `kmPerDay` is the courier's pace. */
    'atlas.courier': (state, { from = null, to = null, kmPerDay = undefined } = {}, tools) => courierDays(worldFrom(state, tools), from, to, { kmPerDay }),
    /**
     * The pack place a place name stands for (anchor.js): `{ name, region, via }` ('pack' | 'town' | 'parent' | 'last' | 'region'; `name` ''
     * for the region alone), or null. `name` defaults to the scene's place, whose own region is used when the atlas has no place for it yet.
     */
    'atlas.anchor': (state, { name = null } = {}, tools) => {
        const scene = scenePlace({ state, query: toolsQuery(tools) });
        const asked = name ?? scene.name;
        const bare = text => keyOf(String(text ?? '').replace(/^\s*the\s+/i, ''));
        const region = bare(asked) === bare(scene.name) ? scene.region : '';
        return anchorOf(worldFrom(state, tools), state?.domains?.atlas ?? null, packWorld(toolsQuery(tools)), asked, { region, regions: packRegions(toolsQuery(tools)) });
    },
    /** The pack place last written on the map in any region, gone to or described, whatever the scene says now (anchor.js `lastMapPlaceOf`): `{ name, region }`, or null. */
    'atlas.lastMapPlace': (state, _args, tools) => lastMapPlaceOf(worldFrom(state, tools), state?.domains?.atlas ?? null, packWorld(toolsQuery(tools))),
    /** The trip between two places (travel.js `travelTime`), or null. `old: true`: by the rules before 22 Dec, for a pulse step stored before them. */
    'atlas.travel': (state, { from = null, to = null, mode = null, map = null, old = false } = {}, tools) => travelTime(mapAt(state, tools).world, from, to, { map: mapSettings(map ?? {}), mode, old: old === true }),
};

/**
 * `beforeGenerate(view)` (SPEC §4.1 step 3): the scene's place goes on the map when the atlas
 * has not got it, has it only by hearsay, or lacks the kind, region or line of what it is that the scene gives. Commits
 * through `{ commands: [{ type: 'atlas.visit', payload }] }`; nothing when there is nothing new.
 */
export function beforeGenerate(view) {
    const atlas = view?.state?.domains?.atlas;
    if (!atlas) return undefined;
    // From the first reply generated on this build, trips rest as the estimate does (trip.js `planTrip`): the mark is a command on the head reply.
    const commands = tripsOn(view) && atlas.tripRest !== true ? [{ type: 'atlas.mark', payload: { tripRest: true } }] : [];
    const scene = scenePlace(view);
    const name = parseLocation(scene.name).name.trim();
    if (!keyOf(name)) return commands.length ? { commands } : undefined;
    const known = findPlace(atlas, name);
    // What a new place is: not a spot's ("Auvoth · Guild Hall" is Auvoth here), not one the place or its pack has, nor one the reader set or cleared.
    const line = parseLocation(scene.name).spot || known?.aboutBy ? '' : cleanAbout(scene.about, STORY_ABOUT);
    const about = line && !worldOf(atlas, packWorld(view.query ?? null)).find(name)?.note ? line : '';
    // A region saved from the scene where a pack says better is mended by a visit (ensurePlace).
    const packRegion = known && !known.regionBy && scene.region && known.region === scene.region ? packPlace(packWorld(view.query ?? null), name)?.region : '';
    // (places saved under a region they do not lie in are put right by the next visit, once)
    const regions = wrongRegions(atlas, packWorld(view.query ?? null), view.query ?? null).length > 0;
    const fresh = regions || !known || !known.discovered || (scene.kind && !known.kind) || (scene.region && !known.region) || Boolean(packRegion && packRegion !== known.region) || Boolean(about)
        // (a return to a place the map has: where the story is now, atlas.here, so a new place it names next goes beside it; a chat whose
        // map has no `here` yet starts it at its next new place, so an older chat plays on as it did until then)
        || (atlas.here !== undefined && known.id !== atlas.here);
    if (!fresh) return commands.length ? { commands } : undefined;
    // (`near`: a new place with no parent goes beside where the story just was before the middle of its region; parent-parts/settle.js)
    const payload = { name: scene.name.trim(), parents: true, near: true, exact: true, fine: true };
    if (scene.kind) payload.kind = scene.kind;
    if (scene.region) payload.region = scene.region;
    if (about) payload.about = about;
    if (regions) payload.regions = true;
    // (where a place with no point yet lies; it goes with a visit sent for another reason and never causes one)
    if (scene.at && !parseLocation(scene.name).spot && (worldOf(atlas, packWorld(view.query ?? null)).find(name)?.x ?? null) === null) Object.assign(payload, { at: scene.at, open: true });
    // (31 Dec: a new stop while a trip is on is guessed on its road; the visit uses it only when nothing tells better)
    const road = tripsOn(view) && !parseLocation(scene.name).spot && !(known && known.x !== undefined)
        ? roadStop(atlas, worldOf(atlas, packWorld(view.query ?? null)), { now: view.state.domains.director?.time?.minutes, here: scene.name, last: atlas.here }) : null;
    if (road) payload.road = road;
    return { commands: [...commands, { type: 'atlas.visit', payload }] };
}

// Whether the trips feature is on (`view.feature` when the host has it, else on).
function tripsOn(view) {
    if (typeof view?.feature !== 'function') return true;
    try {
        return view.feature('story-director.trip') !== false;
    } catch {
        return true;
    }
}
