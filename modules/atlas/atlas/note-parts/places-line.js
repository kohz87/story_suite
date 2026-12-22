// The narrator's "Where places lie" line: direction and distance, as the crow flies, from the scene's place to the places the reader's
// message and the last reply name, then to the nearest city or capital each way (owner, 22 Nov: the narrator sent the road to Auvoth
// "east" from Bluewatch; Auvoth lies west). Only points the code can vouch for (where.js trustedPoint) are used.

import { mapSettings } from '../../places.js';
import { parentOf } from '../parent.js';
import { compassWords } from '../where.js';

/** The line's room in tokens (characters / 4), after the routes in the atlas's tail. */
export const PLACES_TAIL_BUDGET = 100;

const MAJOR = new Set(['capital', 'city']);
// Text folded for finding a name in it: every run of characters other than letters and digits one space; the case is kept, so a name counts
// only as written with its capital ("we rest at dawn" is not the village Rest).
const fold = text => ` ${String(text ?? '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
const proper = name => /^\p{Lu}/u.test(name.trim());

/** Ends the "Where places lie" line, each turn: what a place new to the map needs on its line. */
export const NEW_PLACE_AT = 'Going to a place new to the map: its ~ place line must say at: how far and which way from a known one.';

/**
 * Asks where the scene's place lies when nothing said it, so the map has only a guess beside the last place ('' when it is known, a pack's, or
 * inside a town: a landmark line gives a point of its own, not one in the town).
 */
export function askWhere(world, here, pointOf) {
    const at = world.find(here);
    if (!at || !at.atlasId || at.parent || at.name.includes(' / ') || pointOf(at)) return '';
    // (a map with no known point has no place to tell it from)
    if (!world.places.some(place => !place.hidden && pointOf(place))) return '';
    return `The map does not know where ${at.name} lies. Write once, as the story went: + landmark ${at.name} | at: [how many] km [which way] of [a known place].`;
}

/** "about 70 km", rounded as a traveller would say it (to 1 km under 20, 5 under 100, 10 under 1,000, then 50). */
export function aboutKm(km) {
    const step = km < 20 ? 1 : km < 100 ? 5 : km < 1000 ? 10 : 50;
    return `about ${(Math.max(1, Math.round(km / step) * step)).toLocaleString('en-US')} km`;
}

// The places `said` names, in the order it first names them: a place's name or one of its other names, whole words with the capital, at least
// 3 letters; an other name two places share names neither. A town's part ("Shackles City / Veil Market") is not looked for: the town is.
function namedIn(said, places) {
    const text = fold(said);
    if (!text.trim()) return [];
    const owners = new Map();
    for (const place of places) for (const alias of new Set((place.aliases ?? []).map(fold))) owners.set(alias, (owners.get(alias) ?? 0) + 1);
    const found = [];
    for (const place of places) {
        if (place.name.includes('/')) continue;
        let first = -1;
        for (const name of [place.name, ...(place.aliases ?? [])]) {
            const folded = fold(name);
            if (folded.trim().length < 3 || !proper(name) || (name !== place.name && owners.get(folded) > 1)) continue;
            const at = text.indexOf(folded);
            if (at >= 0 && (first < 0 || at < first)) first = at;
        }
        if (first >= 0) found.push({ place, first });
    }
    return found.sort((a, b) => a.first - b.first).map(entry => entry.place);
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
 * `scale`: km per map unit, or null (no scale to vouch for: directions without km); `maxChars`: the line's room. A named place on another
 * plane says so ("Deepwalker Hall (underground)"). Named places first, then the nearest city or capital in each of the eight
 * directions on the scene's plane, nearest first. A hidden place and one within a kilometre (the same town) are left out, but in a
 * town its known spots come first (`spotsNear`), in metres.
 */
export function placesLine(world, here, { said = '', map, pointOf, scale = null, maxChars = 400 } = {}) {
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
    const named = namedIn(said, others).map(item).filter(Boolean);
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
