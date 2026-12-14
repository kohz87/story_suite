// World events, the daily step: where a recurring event or a minor template happens (spec v0.10 §3 where / Explicit kinds /
// Placeholders, §5 placement). Generic placement weighs places by class (capital/city > town > village > outpost = site; none
// never); a `where` naming kinds picks among matching places whatever their class, equal weight unless the place has `weight`.
// A place under a placeStatus condition gets no templates. Ties break by place id; all weights 0 → equal. Pure.

import { CLASS_WEIGHT, resolveRef } from './geo.js';
import { conditionHolds, standsSomewhere } from './holds-read.js';

const DAY = 1440;
const low = text => String(text ?? '').trim().toLowerCase();

/** The binding of a picked place: `{ place, region, realm }` (names), for @place, @region and @realm (`regionName`: the region's display name when content.regions gives one). */
export const bindOf = place => ({ place: place.name, region: place.region || null, realm: place.realm, ...(place.regionName && place.regionName !== place.region ? { regionName: place.regionName } : {}) });

// The names of the placeStatus conditions (fallen, evacuated, abandoned) that stand somewhere now.
const statusNames = ws => [...ws.declared.values()].filter(entry => entry.placeStatus === true && standsSomewhere(ws, entry.name)).map(entry => entry.name);

/** Whether a placeStatus condition holds on the place today: on it, or on the place it sits under (B12). */
export const masked = (ws, place, day, names = statusNames(ws)) => names.some(name => conditionHolds(ws, name, place.name, day * DAY));

// Whether a place sits in the region / realm a `where` narrows to (spec §3: kinds "optionally with region/realm"); an entry the map
// does not resolve, or resolves as another kind, matches nothing (the author's restriction is kept, never dropped).
function inNarrow(geo, where, place) {
    for (const [key, kind] of [['region', 'region'], ['realm', 'realm']]) {
        if (!where?.[key]) continue;
        const found = resolveRef(geo, where[key]);
        if (found?.kind !== kind) return false;
        if (kind === 'region' ? low(found.name) !== low(place.region) : found.name !== place.realm) return false;
    }
    return true;
}

/**
 * The places `where` allows, each `{ place, weight }`, in place id order. `where`: { fit } (anywhere generic), { kinds } (explicit),
 * { refs } (places, or every generic place in the named regions/realms), or null (anywhere generic); `region` / `realm` on a kinds
 * (or kinds-less) `where` narrow it to that region / realm. `template`: skip masked places.
 */
export function placesFor(ws, where, day, { template = false } = {}) {
    const list = allowed(ws.geo, where);
    const names = template ? statusNames(ws) : [];
    return names.length ? list.filter(({ place }) => !masked(ws, place, day, names)) : list;
}

// The places a `where` allows on a built map are the same every day: worked out once per `where` (an event's own, kept for the step).
const ANYWHERE = {};
const lists = new WeakMap();
function allowed(geo, where) {
    let kept = lists.get(geo);
    if (!kept) lists.set(geo, kept = new WeakMap());
    const key = where && typeof where === 'object' ? where : ANYWHERE;
    let list = kept.get(key);
    if (!list) kept.set(key, list = Object.freeze(allowedOn(geo, where)));
    return list;
}

function allowedOn(geo, where) {
    let list;
    if (where?.kinds?.length) {
        const kinds = new Set(where.kinds.map(low));
        list = geo.places.filter(place => (kinds.has(low(place.kind)) || kinds.has(place.klass)) && inNarrow(geo, where, place)).map(place => ({ place, weight: place.weight ?? 1 }));
    } else {
        const generic = geo.places.filter(place => place.klass !== 'none').map(place => ({ place, weight: place.weight ?? CLASS_WEIGHT[place.klass] ?? 1 }));
        if (where?.refs?.length) {
            const named = where.refs.map(ref => resolveRef(geo, ref)).filter(Boolean);
            list = generic.filter(({ place }) => named.some(found => (found.kind === 'place' ? found.name === place.name : found.kind === 'region' ? low(found.name) === low(place.region) : found.kind === 'realm' && found.name === place.realm)));
            for (const found of named) if (found.kind === 'place' && found.place.klass === 'none') list.push({ place: found.place, weight: found.place.weight ?? 1 });
        } else list = generic.filter(({ place }) => inNarrow(geo, where, place));
    }
    return list.sort((a, b) => (a.place.id < b.place.id ? -1 : a.place.id > b.place.id ? 1 : 0));
}

/** A weighted pick with one draw in [0, 1): cumulative over the list in order; all weights 0 → equal. Null for an empty list. */
export function weightedPick(list, draw) {
    if (!list.length) return null;
    const total = list.reduce((sum, item) => sum + Math.max(0, item.weight), 0);
    const weights = total > 0 ? list.map(item => Math.max(0, item.weight)) : list.map(() => 1);
    const sum = total > 0 ? total : list.length;
    let at = draw * sum;
    for (let index = 0; index < list.length; index += 1) {
        if (at < weights[index]) return list[index].place;
        at -= weights[index];
    }
    return list[list.length - 1].place;
}
