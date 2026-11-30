// The job: finding the place a start line names among the selected world's places, and the scene place it makes. Pure.

import { foldKey, oneLine } from '../text.js';

const key = value => foldKey(oneLine(value));

/**
 * The place `text` names among `places` (as `packs.content` gives them) of the world `world`: by name or alias first (letter case ignored), then by file id,
 * then by `pack.<pack>/<id>`. → `{ place }`, `{ ambiguous: [names] }` when a name or alias fits two places, or `{}` for no place.
 */
export function findStartPlace(text, { world, places = [] }) {
    const own = places.filter(place => place.pack === world);
    const wanted = key(text);
    const named = own.filter(place => [place.name, ...(place.aliases ?? [])].some(word => key(word) === wanted));
    if (named.length > 1) return { ambiguous: named.map(place => place.name) };
    const place = named[0] ?? own.find(entry => key(entry.slug) === wanted) ?? own.find(entry => key(entry.id) === wanted);
    return place ? { place } : {};
}

/** `{ name, kind, region }` of a pack place, as the world's start place is made (packs/content-parts/start-v4.js): the region by its name. */
export function scenePlaceOf(place, regions = []) {
    const region = regions.find(entry => entry.id === place.region);
    return { name: place.name, kind: place.kind ?? '', region: region?.name ?? place.region ?? '' };
}
