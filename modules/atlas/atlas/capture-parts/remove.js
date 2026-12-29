// `atlas.remove`: the reader takes a place the story made off the map (the Edit window's Remove; owner, 29 Dec: a town made up for an area's name stayed).

import { parseLocation } from '../../places.js';
import { findPlace, isRecord } from '../domain.js';
import { packWorld, worldOf } from '../world.js';
import { asText, queryOf } from './shared-helpers.js';

// The atlas place the scene is at, or null (a host with no scene has none).
function sceneAt(ctx, atlas) {
    try {
        return findPlace(atlas, parseLocation(asText(ctx.query('scene.place', {})?.name)).name.trim());
    } catch {
        return null;
    }
}

/**
 * `atlas.remove { place }`: the place, its names and the story's ways to it leave the map. A pack's place, the one the party is at and one other
 * places sit in stay. A story that names it again puts it on the map as new.
 */
export function remove(ctx, payload = {}) {
    if (!isRecord(payload) || typeof payload.place !== 'string') return ctx.fail('INVALID', 'Say which place: { place }.');
    const atlas = ctx.draft('atlas');
    const place = findPlace(atlas, payload.place);
    const row = worldOf(atlas, packWorld(queryOf(ctx))).find(place?.id ?? payload.place);
    if (row && !row.storyMade) return ctx.fail('REFUSED', `${row.name} belongs to your world pack, so it stays on the map.`);
    if (!place) return ctx.fail('NOT_FOUND', 'This place is not saved on the map yet.');
    if (sceneAt(ctx, atlas)?.id === place.id) return ctx.fail('REFUSED', `You are at ${place.name} now. Leave it first, then remove it.`);
    const inside = Object.values(atlas.places).filter(each => each.parent === place.id).map(each => each.name).sort();
    if (inside.length) {
        const more = inside.length > 3 ? ` and ${inside.length - 3} more` : '';
        return ctx.fail('REFUSED', `Other places still sit in ${place.name}: ${inside.slice(0, 3).join(', ')}${more}. Give them a place of their own ("Where it lies") or remove them first.`);
    }
    const { id, name } = place;
    for (const [key, target] of Object.entries(atlas.keys)) if (target === id) delete atlas.keys[key];
    for (const route of Object.values(atlas.routes)) if (route.from === id || route.to === id) delete atlas.routes[route.id];
    // (what is kept under its own id; a pack's id is not its own)
    for (const table of [atlas.placeRefs, atlas.placeRegions, atlas.danger?.places]) if (table) delete table[id];
    if (atlas.focus === id) atlas.focus = null;
    delete atlas.places[id];
    return { summary: `${name} is off the map.`, narrate: false, data: { place: id } };
}
