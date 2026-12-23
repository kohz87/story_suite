// The narrator's "Where places lie" line: direction and distance, as the crow flies, from the scene's place to the places the reader's
// message and the last reply name, then to the nearest city or capital each way (owner, 22 Nov: the narrator sent the road to Auvoth
// "east" from Bluewatch; Auvoth lies west). Only points the code can vouch for (where.js trustedPoint) are used.

import { mapSettings } from '../../places.js';
import { parentOf } from '../parent.js';
import { compassWords } from '../where.js';
import { namedPlaces } from './named-places.js';

/** The line's room in tokens (characters / 4), after the routes in the atlas's tail. */
export const PLACES_TAIL_BUDGET = 100;

const MAJOR = new Set(['capital', 'city']);

/** "about 70 km", rounded as a traveller would say it (to 1 km under 20, 5 under 100, 10 under 1,000, then 50). */
export function aboutKm(km) {
    const step = km < 20 ? 1 : km < 100 ? 5 : km < 1000 ? 10 : 50;
    return `about ${(Math.max(1, Math.round(km / step) * step)).toLocaleString('en-US')} km`;
}

// The places `said` names (named-places.js). A town's part written in full ("Shackles City / Veil Market") tells of the town; by its own other name alone it is left out.
function namedIn(world, said, people) {
    const towns = namedPlaces(world, said, people).map(({ place, alias }) => (!place.name.includes('/') ? place : alias ? null : world.find(place.name.split('/')[0].trim())));
    return [...new Set(towns.filter(Boolean))];
}

// "Rag Barge 300 m east": the known spots of the town the scene is in, nearest first, at most five, so a distance once told stays the same.
// Never from or to a guessed point. With no scale the map can vouch for, only between places the story told (measured by the setting's).
const MOST_SPOTS = 5;
function spotsNear(world, at, up, { map, scale }) {
    const town = up ?? at;
    if (at.guessed || !Number.isFinite(at.x)) return [];
    const inTown = place => place.parent === town.id || place.name.startsWith(`${town.name} / `);
    const km = scale ?? mapSettings(map).kmPerUnit;
    return world.places
        .filter(place => place.id !== at.id && !place.hidden && !place.guessed && Number.isFinite(place.x) && (place.layer || '') === (at.layer || '') && inTown(place))
        .filter(place => scale !== null || (place.told && (at.told || at.id === town.id)))
        .map(place => {
            const metres = Math.max(50, Math.round(Math.hypot(place.x - at.x, place.y - at.y) * km * 20) * 50);
            const way = compassWords(at, place, map);
            const name = place.name.startsWith(`${town.name} / `) ? place.name.slice(town.name.length + 3) : place.name;
            return way ? { place, metres, text: `${name} ${metres.toLocaleString('en-US')} m ${way}` } : null;
        })
        .filter(Boolean)
        .sort((a, b) => a.metres - b.metres || (a.place.name < b.place.name ? -1 : 1))
        .slice(0, MOST_SPOTS);
}

/**
 * "Where places lie from Bluewatch Village, as the crow flies: Shackles City about 1,650 km south-west · Auvoth about 70 km west." or ''.
 * `here`: the scene's place name; `said`: the reader's message and the last reply; `pointOf(place)`: its vouched-for point or null;
 * `scale`: km per map unit, or null (no scale to vouch for: directions without km); `maxChars`: the line's room; `people`: the names that mean a person (people-names.js). A named place on another
 * plane says so ("Deepwalker Hall (underground)"). Named places first, then the nearest city or capital in each of the eight
 * directions on the scene's plane, nearest first. A hidden place and one within a kilometre (the same town) are left out, but in a
 * town its known spots come first (`spotsNear`), in metres.
 */
export function placesLine(world, here, { said = '', map, pointOf, scale = null, maxChars = 400, people = null } = {}) {
    const at = world.find(here);
    if (!at) return '';
    const up = (at.parent ? world.find(at.parent) : parentOf(at.name, world)?.parent) ?? null;
    const from = pointOf(at) ?? (up ? pointOf(up) : null);
    const spots = spotsNear(world, at, up, { map, scale });
    if (!from && !spots.length) return '';
    const layer = at.layer || up?.layer || '';
    const others = world.places.filter(place => !place.hidden && place.id !== at.id && place.id !== up?.id);
    // Named places on any plane (the reader or the story asked about them); the cities each way only on the scene's own plane.
    const sameLayer = others.filter(place => (place.layer || '') === layer);
    const item = place => {
        const point = from ? pointOf(place) : null;
        if (!point) return null;
        const units = Math.hypot(point.x - from.x, point.y - from.y);
        const km = scale ? units * scale : null;
        const way = compassWords(from, point, map);
        if (!way || (km !== null && km < 1)) return null;
        const plane = (place.layer || '') !== layer ? ` (${place.layer || 'surface'})` : '';
        return { place, km: km ?? units, way, text: `${place.name}${plane} ${km === null ? '' : `${aboutKm(km)} `}${way}` };
    };
    const named = namedIn(world, said, people).filter(place => others.includes(place)).map(item).filter(Boolean);
    const shown = new Set(named.map(entry => entry.place.id));
    const nearestEachWay = new Map();
    for (const place of sameLayer) {
        if (!MAJOR.has(String(place.kind ?? '').toLowerCase()) || shown.has(place.id)) continue;
        const entry = item(place);
        if (!entry) continue;
        const best = nearestEachWay.get(entry.way);
        if (!best || entry.km < best.km || (entry.km === best.km && entry.place.name < best.place.name)) nearestEachWay.set(entry.way, entry);
    }
    const majors = [...nearestEachWay.values()].sort((a, b) => a.km - b.km || (a.place.name < b.place.name ? -1 : a.place.name > b.place.name ? 1 : 0));
    const head = `Where places lie from ${at.name}, as the crow flies: `;
    let text = '';
    for (const entry of [...spots.filter(spot => !shown.has(spot.place.id)), ...named, ...majors]) {
        const next = text ? `${text} · ${entry.text}` : entry.text;
        if ((head + next + '.').length > maxChars) break;
        text = next;
    }
    return text ? `${head}${text}.` : '';
}
