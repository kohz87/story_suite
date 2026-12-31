// Assigning parent references and map coordinates to atlas places.

import { childOffset, keyOf, orderedPlaces, revOf, round3 as round } from '../domain.js';
import { mapSettings } from '../../places.js';
import { kmScale } from '../where.js';
import { packPlace, worldOf } from '../world.js';
import { parentOf } from './resolve.js';

export { childOffset };

/**
 * The middle `{ x, y }` of the placed places (finite x and y) whose region is `region` (compared by key: `regionKey`, else the text's own),
 * or null when there are none. `places`: `[{ region, x, y }]`. The caller falls back to the last scene place, then to no coordinates.
 */
export function regionAnchor(places, region, regionKey = keyOf) {
    const want = regionKey(region);
    if (!want) return null;
    const placed = (Array.isArray(places) ? places : []).filter(place => regionKey(place?.region) === want && Number.isFinite(place.x) && Number.isFinite(place.y));
    if (!placed.length) return null;
    const sum = placed.reduce((acc, place) => ({ x: acc.x + place.x, y: acc.y + place.y }), { x: 0, y: 0 });
    return { x: round(sum.x / placed.length), y: round(sum.y / placed.length) };
}

const pointOf = place => (Number.isFinite(place?.x) && Number.isFinite(place?.y) ? { x: place.x, y: place.y } : null);
const around = (anchor, key) => {
    const { dx, dy } = childOffset(key);
    return { x: round(anchor.x + dx), y: round(anchor.y + dy) };
};

// A guessed spot in a town (30 Dec: a few hundred metres from its middle, where a child's offset is some km): `{ x, y, off }`, `off` in map units, so it follows the town.
const round6 = value => Math.round(value * 1e6) / 1e6;
const SPOT_SHRINK = 0.7;   // (the child's offset is 0.3 to 0.5 units: 210 to 350 m)
function spotIn(ctx, atlas, pack, town, key) {
    const map = mapSettings(typeof ctx?.settings === 'function' ? ctx.settings()?.map : undefined);
    const scale = kmScale(worldOf(atlas, pack), map) ?? map.kmPerUnit;
    const { dx, dy } = childOffset(key);
    const off = { dx: round6(dx * SPOT_SHRINK / scale), dy: round6(dy * SPOT_SHRINK / scale) };
    return { x: round6(town.x + off.dx), y: round6(town.y + off.dy), off };
}

// The newest visited place that has a point (the scene's place before this one) as `{ rev, point, region }`, or null; ties go to the later one.
function previousPlace(atlas, world, skip) {
    let best = null;
    for (const own of orderedPlaces(atlas)) {
        const seen = world.find(own.id);
        if (own.id === skip || !own.discovered || !pointOf(seen)) continue;
        if (!best || own.rev >= best.rev) best = { rev: own.rev, point: pointOf(seen), region: seen.region ?? '' };
    }
    return best;
}

// Rule 2 without a parent: the middle of the placed places of the region, else next to the previous place, else null. `near` (a visit
// that asks it, region-key.js's key): next to the previous place first while it is in the same region (or either has none), as a road out
// of town is (owner, 18 Dec: a culvert 20 km from Ninebarge Crossing was drawn in the capital, the middle of the places the story had
// filed in that region); a previous place in another region gives the middle of the new one's region, pack places counted by their id.
function looseSpot(atlas, world, place, near = null, from = undefined) {
    const others = world.places.filter(other => other.id !== place.id && !other.hidden);
    // (`from`: atlas.here, where the story went last; a chat from before it has none, so the newest place written stands in)
    const was = from && from !== place.id ? world.find(from) : null;
    const last = was && pointOf(was) ? { point: pointOf(was), region: was.region ?? '' } : previousPlace(atlas, world, place.id);
    let anchor;
    if (near) {
        const same = last && (!near(place.region) || !near(last.region) || near(last.region) === near(place.region));
        anchor = same ? last.point : regionAnchor(others, place.region, near) ?? last?.point ?? null;
    } else anchor = regionAnchor(others, place.region) ?? last?.point ?? null;
    return anchor ? around(anchor, keyOf(place.name)) : null;
}

/**
 * Gives the atlas place `place` its `parent` and saved coordinates (rules 1 and 2): a parent from its saved `parent` or its name (made
 * with `ensure`, the caller's ensurePlace, when the story named a parent the map lacks) and the parent's point plus the child's fixed
 * offset; with no parent the region's middle, else the previous place, else nothing. A parent with no point is placed first. Coordinates
 * it gives are marked `auto` (a pack's win over them, a reader's edit clears the mark). Leaves a pack place and a place that has
 * coordinates as it is. `canMake`: whether the atlas has room for one more place. `near`: a region key (region-key.js) when the visit
 * asks for the previous place first (looseSpot); `from`: the id of the place the story went to last (atlas.here). `exact` (30 Dec): a spot in a town is guessed a few
 * hundred metres from its middle; `open`: the name's first part is only a region, so no town is made for it.
 * `road` (31 Dec): the point on the trip's road for a stop in no town (road-stop.js), taken before the previous place. Returns whether anything changed.
 */
export function settlePlace(atlas, ctx, pack, place, { ensure, canMake = true, seen = new Set(), world: given, near = null, from = undefined, exact = false, open = false, road = null } = {}) {
    if (!place || place.x !== undefined || packPlace(pack, place.name) || seen.has(place.id)) return false;
    seen.add(place.id);
    const world = given ?? worldOf(atlas, pack);
    const apart = { find: ref => { const found = world.find(ref); return found?.id === place.id ? null : found; } };
    const saved = place.parent ? apart.find(place.parent) : null;
    const found = open ? null : saved ? { parent: saved, text: saved.name } : parentOf(place.name, apart);
    if (found && (found.parent || canMake)) {
        let own = found.parent?.atlasId ? atlas.places[found.parent.atlasId] : null;
        if (!own) {
            const made = ensure(atlas, ctx, pack, found.parent?.name ?? found.text, { discovered: false, region: place.region });
            own = made.place;
            const spot = made.created && !found.parent ? looseSpot(atlas, worldOf(atlas, pack), own, near, from) : null;
            if (spot) Object.assign(own, spot, { auto: true });
        } else if (!pointOf(world.find(own.id))) settlePlace(atlas, ctx, pack, own, { ensure, canMake, seen, near, from, exact });
        const point = pointOf(worldOf(atlas, pack).find(own.id));
        // A place inside a town is in the town's region (the map shows it on the same layer).
        const region = place.region || found.parent?.region || own.region || '';
        if (place.parent === own.id && region === place.region && !point) return false;
        place.parent = own.id;
        place.region = region;
        if (point) Object.assign(place, exact ? spotIn(ctx, atlas, pack, point, keyOf(place.name)) : around(point, keyOf(place.name)), { auto: true });
        place.rev = revOf(ctx);
        return true;
    }
    const spot = pointOf(road) ?? looseSpot(atlas, world, place, near, from);
    if (!spot) return false;
    Object.assign(place, spot, { auto: true });
    place.rev = revOf(ctx);
    return true;
}

/**
 * "Tidy the map": settlePlace for each visited atlas place that has no coordinates, a parent before its children. Returns how many got
 * coordinates (a place that only learns its parent is not counted: nothing can be drawn for it yet).
 */
export function tidyPlaces(atlas, ctx, pack, options) {
    const seen = new Set();
    let count = 0;
    // The joined world is built once and rebuilt only after a change (a place that settles to nothing changes nothing).
    let world = null;
    for (const own of orderedPlaces(atlas)) {
        const place = atlas.places[own.id];
        if (!place?.discovered || place.x !== undefined) continue;
        world ??= worldOf(atlas, pack);
        const changed = settlePlace(atlas, ctx, pack, place, { ...options, seen, world });
        if (changed) world = null;
        if (changed && place.x !== undefined) count += 1;
    }
    return count;
}
