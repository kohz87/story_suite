// Story Director v2, world: world news is held while the chat is nowhere on the packs' map yet: the place asked about is no pack place or
// map region, and the story has been to no pack place it could be read from. Nothing counts as heard then; once a map place is known,
// each happening arrives by courier from where it happened, so what is already due is heard at once. A pack with no map holds nothing.
// Reads only the packs and the stored atlas, so it is the same on replay. Pure.

import { queryOf, tryQuery } from './known-parts/query.js';
import { placeInfo } from './news-reach.js';

/** Whether news that travels is held at `here` (the place news is heard at, news-reach.js `hearAt`; '' for none). */
export function newsHeld(geo, tools, here) {
    const onMap = name => geo.byName.has(String(name ?? '').trim().toLowerCase());
    if (!geo.byName.size) return false;
    if (here && (onMap(here) || placeInfo(geo, tools, here)?.area)) return false;
    const visited = tryQuery(queryOf(tools), 'atlas.places', { discovered: true }, []);
    return !(Array.isArray(visited) ? visited : []).some(place => onMap(place?.name));
}
