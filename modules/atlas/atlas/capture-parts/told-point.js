// A new place the story tells the way to ("Fernhollow lies a day north"): its `way:` on the route line, or `at: 12 km north of Place` on
// its landmark line, puts it on the map from the place it is told from, so later lines give its direction from the code (owner, 22 Nov:
// "the direction to a new place should be post narrative: the narrative says how far and which way, then it gets saved"). The point is
// worked out when the line is read, from the line, the map so far, the pack's roads and the reader's map settings, and stored: a reload, a
// middle delete or a rebuild replays the stored point. A swipe or a Re-read reads the line again, so a map setting changed in between (north
// flipped) gives the point under the new setting, as a trip's plan does (trip-capture.js). A told point whose anchor's reply is later deleted
// keeps the point it was given.

import { DEFAULT_PACES, MODERN_PACES, mapSettings } from '../../places.js';
import { round3 } from '../domain.js';
import { packPlace, worldOf } from '../world.js';
import { anchorPlace } from '../told-from.js';
import { kmScale, trustedPoint } from '../where.js';
import { plainWords } from './told-place.js';
import { MAX_TOLD_KM, stepOf } from './told-words.js';

export { toldAt, wayOf } from './told-words.js';

/**
 * km a route's time stands for (`era`: the map's). Pre-modern: a day's pace by its kind (river by boat, sea by ship, the rest on foot), an
 * hour a fifth of a day's. Modern: km an hour by its kind (road by car, rail by train, river by ferry, sea by ship, a trail on foot), a day
 * eight hours of it.
 */
export function routeKm(route, era = 'pre-modern') {
    const kind = String(route?.kind ?? '');
    const days = Number(route?.days) || 0, hours = Number(route?.hours) || 0;
    let km;
    if (era === 'modern') {
        const hourly = /sea|ocean/.test(kind) ? MODERN_PACES.ship : /river|canal|lake|ferry/.test(kind) ? MODERN_PACES.ferry : /rail|train/.test(kind) ? MODERN_PACES.train
            : /trail|path|foot/.test(kind) ? MODERN_PACES.foot : MODERN_PACES.car;
        km = (days * 8 + hours) * hourly;
    } else {
        const day = /sea|ocean/.test(kind) ? DEFAULT_PACES.ship : /river|canal|lake/.test(kind) ? DEFAULT_PACES.boat : DEFAULT_PACES.foot;
        km = days * day + hours * day / 5;
    }
    return km > 0 ? km : null;
}

/**
 * Puts atlas place `place` (a draft) `km` along the road (straight line: km ÷ the road factor; `straight`: km is already straight) the
 * `way` from atlas or pack place `from` (a name), when the story may: `place` is no pack's and has no point the code vouches for (none,
 * or the map's guess), and `from` has one. Its point is then the story's (no `auto` mark). `loose`: a full stop after the name and
 * "the" before it are passed over; `words`: what the line said, kept with the place. `back`: the way is from `place` to `from`
 * (a route line's first place is the new one). Returns whether it was placed.
 */
export function placeTold(ctx, atlas, pack, place, { from, way, km, straight = false, back = false, loose = false, words = '' }) {
    if (!place || !stepOf(way, 1, {}) || !(km > 0 && km <= MAX_TOLD_KM) || packPlace(pack, place.name)) return false;
    const settings = typeof ctx?.settings === 'function' ? ctx.settings() : {};
    const map = mapSettings(settings?.map);
    const world = worldOf(atlas, pack, map);
    const packHas = name => Number.isFinite(packPlace(pack, name)?.x);
    const vouched = entry => trustedPoint(entry, { atlas, world, packHas });
    const self = world.find(place.id);
    const origin = world.find(from) ?? (loose ? anchorPlace(world, from, null) : null);
    const start = origin && origin.id !== self?.id ? vouched(origin) : null;
    if (!start || (self && vouched(self)) || (place.off && !place.auto)) return false;
    // (no scale the map can vouch for: the setting's, so the story's own places still lie the km it told from one another)
    const units = (straight ? km : km / map.roadFactor) / (kmScale(world, map) ?? map.kmPerUnit);
    const { dx, dy } = stepOf(way, back ? -units : units, map);
    place.x = round3(start.x + dx);
    place.y = round3(start.y + dy);
    // (what an earlier visit was told, from a guessed point, no longer holds)
    delete place.off;
    delete place.told;
    delete place.auto;
    // (the line's own words, for the place's Edit, as a place line's are kept)
    if (words && !place.parent) place.told = plainWords(words, origin);
    return true;
}
