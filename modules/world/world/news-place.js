// Story Director v2, world: where world news is heard at. A scene place with a map position (a pack place or a map region) is heard at as it is.
// With none (an unknown name, a region the map does not have, no place at all), news is heard as at the pack place last written on the map,
// gone to or described (`atlas.lastMapPlace`). A chat that never had one has nowhere to hear it: the daily step's happenings and a pack's events are held until it
// does, then arrive by courier from where they happened. A pack with no map keeps the place as it is and holds nothing.
// Reads only the packs and the stored atlas, so it is the same on replay. Pure.

import { queryOf, tryQuery } from './known-parts/query.js';
import { text } from './known-parts/shared-text.js';
import { placeInfo } from './news-reach.js';

/** `{ place, held }` for `here` (the place news.js would hear at, news-reach.js `hearAt`; '' for none). */
export function newsPlace(geo, tools, here) {
    if (!geo.byName.size || geo.byName.has(text(here).toLowerCase()) || (here && placeInfo(geo, tools, here)?.area)) return { place: here, held: false };
    const last = text(tryQuery(queryOf(tools), 'atlas.lastMapPlace', {}, null)?.name);
    return last ? { place: last, held: false } : { place: here, held: true };
}
