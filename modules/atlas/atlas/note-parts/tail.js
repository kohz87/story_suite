// Building the atlas and trip tail lines and reading the scene's place.

import { mapSettings } from '../../places.js';
import { packPlace, packWorld, worldOf } from '../world.js';
import { parentOf } from '../parent.js';
import { travelTime } from '../travel.js';
import { TRIP_FEATURE, calendarOf, tripLines, tripView } from '../trip.js';
import { TAIL_BUDGET } from './grammar.js';
import { compassWords, kmScale, scaledMap, trustedPoint } from '../where.js';
import { hereLine, mentionedLine, notedPlace } from './about-lines.js';
import { THREADS_FEATURE } from '../../../time/tracker/threads.js';
import { beastsLine } from './beasts-line.js';
import { marketLine } from './market-line.js';
import { itemsTracked } from '../../../../core/tracker/switch.js';
import { NEW_PLACE_AT, NEW_PLACE_SAID, askWhere } from './ask-place.js';
import { peopleNames } from './people-names.js';
import { PLACES_TAIL_BUDGET, placesLine } from './places-line.js';
import { wayLine } from './way-line.js';
import { openRoad } from '../open-road.js';
import { anchorOf, packRegions } from '../anchor.js';

// Characters the line may take: Story Block estimates tokens as characters / 4.
const MAX_CHARS = TAIL_BUDGET * 4;

const settingsOf = view => (typeof view?.settings === 'function' ? view.settings() : view?.settings) ?? {};
const queryOf = view => (typeof view?.query === 'function' ? (name, args) => view.query(name, args) : null);
const packOf = view => packWorld(queryOf(view));
// The world-events switch, read by name (the world module's feature; off when the host cannot say).
function worldEventsOn(view) {
    try { return typeof view?.feature === 'function' && view.feature('story-director.world-events') === true; } catch { return false; }
}

/** The scene's place `{ name, kind, region, about, at }` (`about`, `at`: what the narrator said a new place is and where it lies, else '') through the `scene.place` query, else the state. */
export function scenePlace(view) {
    let place = null;
    try {
        if (typeof view?.query === 'function') place = view.query('scene.place');
    } catch {
        place = null;
    }
    place ??= view?.state?.domains?.scene?.place ?? null;
    return { name: String(place?.name ?? ''), kind: String(place?.kind ?? ''), region: String(place?.region ?? ''), about: String(place?.about ?? ''), at: String(place?.at ?? '') };
}

// Any point a place has (the default for a caller without the atlas): routesLine's own callers pass the vouched-for one (where.js).
const anyPoint = place => (Number.isFinite(place?.x) && Number.isFinite(place?.y) ? { x: place.x, y: place.y } : null);

// The time a route's item says, `{ days, text }`: on a river with a bank road both ways of going, "3 days by boat, 5 on foot" (`days` the shorter).
function timeOf(world, route, from, to, map) {
    const alone = { places: world.places, routes: [route], find: world.find };
    const trip = travelTime(alone, from, to, { map });
    if (!trip) return null;
    const boat = trip.mode === 'foot' && trip.banks?.length ? travelTime(alone, from, to, { map, mode: 'boat' }) : null;
    return boat && boat.text !== trip.text ? { days: Math.min(trip.days, boat.days), text: `${boat.text} by boat, ${trip.text.replace(/ days?$/, '')} on foot` } : { days: trip.days, text: trip.text };
}

/** "Routes from Bluewatch Village: Old Weir (east) by road, 2 h · Thunder Ruins (north) by trail, ≈ 1.5 days." or ''. */
export function routesLine(world, here, { map, pointOf = anyPoint } = {}) {
    const at = world.find(here);
    if (!at) return '';
    // Street legs inside a city ("Highmark Capital / Crown Keep", 0.5 day) tell the narrator nothing: skip a leg whose two ends are the same
    // town's parts (one the other's parent, or both under one parent); legs leaving the town stay.
    const parentId = place => (place.parent ? world.find(place.parent) : parentOf(place.name, world)?.parent)?.id ?? null;
    const insideOf = place => {
        const upId = parentId(place);
        return other => other.id === upId || parentId(other) === place.id || (upId !== null && parentId(other) === upId);
    };
    const otherEnd = (route, id) => world.places.find(place => place.id === (route.from === id ? route.to : route.from));
    // A place with no way out of its own ("Auvoth · Southern Gatehouse"), or only street legs inside its town (a district whose one road
    // is to its city), goes by the town's routes and names it.
    const up = at.parent ? world.find(at.parent) : parentOf(at.name, world)?.parent ?? null;
    const insideAt = insideOf(at);
    const leaves = world.routes.some(route => {
        if (route.from !== at.id && route.to !== at.id) return false;
        const other = otherEnd(route, at.id);
        return other && !insideAt(other);
    });
    const from = !leaves && up && up.id !== at.id ? up : at;
    const inside = insideOf(from);
    // (scaled on the whole map: one route alone tells no scale)
    const scaled = scaledMap(world, map);
    const items = world.routes
        .filter(route => route.from === from.id || route.to === from.id)
        .map(route => {
            const other = otherEnd(route, from.id);
            return { other, route, trip: other ? timeOf(world, route, from.id, other.id, scaled) : null };
        })
        .filter(entry => entry.other && !inside(entry.other))
        .sort((a, b) => (a.trip?.days ?? Infinity) - (b.trip?.days ?? Infinity) || a.other.name.localeCompare(b.other.name));
    const head = `Routes from ${from.name}: `;
    let text = '';
    const seen = new Set();
    for (const { other, route, trip } of items) {
        if (seen.has(other.id)) continue;
        seen.add(other.id);
        // The way the far end lies (owner, 22 Nov: the narrator sent the Bluewatch–Auvoth road "east"; Auvoth lies west): none from a guessed point.
        const direction = compassWords(pointOf(from), pointOf(other), map);
        const item = `${other.name}${direction ? ` (${direction})` : ''}${route.kind ? ` by ${route.kind}` : ''}${trip ? `, ${trip.text}` : ''}`;
        const next = text ? `${text} · ${item}` : item;
        if ((head + next + '.').length > MAX_CHARS) break;
        text = next;
    }
    return text ? `${head}${text}.` : '';
}

// The view's map: the atlas with the pack's places, and whether the pack gives a place its point.
function mapOf(view) {
    const atlas = view.state.domains.atlas;
    const pack = packOf(view);
    const map = mapSettings(settingsOf(view).map);
    const packHas = name => { const found = packPlace(pack, name); return Number.isFinite(found?.x) && Number.isFinite(found?.y); };
    return { atlas, pack, map, world: worldOf(atlas, pack, map), packHas };
}

/** `context.tail(view)` → `{ lines, optional }` (SPEC §5). */
export function atlasTail(view) {
    const atlas = view?.state?.domains?.atlas;
    if (!atlas) return { lines: [], optional: [] };
    const here = scenePlace(view).name;
    if (!here.trim()) return { lines: [], optional: [] };
    const { pack, map, world, packHas } = mapOf(view);
    const pointOf = place => trustedPoint(place, { atlas, world, packHas });
    let line = routesLine(world, here, { map, pointOf });
    // World events on (LAB2-3): a place with no routes of its own the story made (a tavern) gives the routes of the pack place it stands for (anchor.js), as the news and conditions do.
    if (!line && worldEventsOn(view)) {
        const anchor = anchorOf(world, atlas, packOf(view), here, { region: scenePlace(view).region, regions: packRegions(queryOf(view)) });
        if (anchor?.name && anchor.via !== 'pack') line = routesLine(world, anchor.name, { map, pointOf });
    }
    // What this place is and what is cheap and dear there (in the wild: what lives there), and where places lie (as the crow flies) with what the named ones are: each its own room in the part's budget; the last optional line is the first to go when the tail is full.
    const noted = notedPlace(world, here);
    const said = [view?.chat?.lastUser, view?.chat?.lastReply].filter(text => typeof text === 'string').join('\n');
    const people = peopleNames(queryOf(view));
    const where = placesLine(world, here, { said, map, pointOf, scale: kmScale(world, map), maxChars: PLACES_TAIL_BUDGET * 4, people });
    // (a place the narrator gave no `at:` is asked for while the scene is there; the landmark line that answers is the threads feature's)
    const canTell = typeof view?.feature !== 'function' || view.feature(THREADS_FEATURE) !== false;
    // (while the tracking model records where places lie, the narrator is asked to say it in the story)
    const kept = canTell && itemsTracked();
    const ask = canTell ? askWhere(world, here, pointOf, { story: kept }) : '';
    // (the way to a far place just named: before the trip there is on, whose own line then tells it)
    const { now, shown } = tripNow(view);
    const way = wayLine(world, here, said, { atlas, pack, query: queryOf(view), map, pointOf, now, trip: shown, people });
    return { lines: [], optional: [ask, hereLine(noted), marketLine(world, here) || beastsLine(world, here), line, way, where && `${where} ${kept ? NEW_PLACE_SAID : NEW_PLACE_AT}`, mentionedLine(world, said, noted ?? world.find(here), people)].filter(Boolean) };
}

// The trip that is on, `{ now, shown }`: the story minute and trip.js tripView's (null for none); both null while trips are off or the clock is not set.
function tripNow(view) {
    const none = { now: null, shown: null };
    const atlas = view?.state?.domains?.atlas;
    if (!atlas?.trips || (typeof view?.feature === 'function' && view.feature(TRIP_FEATURE) === false)) return none;
    const query = queryOf(view);
    let asked = null;
    try { asked = query ? query('director.time', {}) : null; } catch { asked = null; }
    const minutes = Number.isSafeInteger(asked?.minutes) ? asked.minutes : view?.state?.domains?.director?.time?.minutes;
    if (!Number.isSafeInteger(minutes)) return none;
    return { now: minutes, shown: tripView(atlas, { now: minutes, here: scenePlace(view).name, calendar: calendarOf(query) }) };
}

/**
 * The trip's tail lines (a context part under feature `story-director.trip`): while a trip is on, "On the road: …", and when a stage's
 * arrival has passed and the story has not moved the place, the cue to write `~ place` (trip.js `tripLines`). `{ lines, optional }`.
 */
export const tripTail = view => {
    const { shown } = tripNow(view);
    return { lines: tripLines(shown, { open: shown?.phase === 'road' && legOpen(view, shown.legs[shown.leg - 1]) }), optional: [] };
};

// Whether the leg the party is on is a road with no town beside it, by the map's vouched-for points.
function legOpen(view, leg) {
    const { atlas, world, packHas } = mapOf(view);
    return openRoad(world, world.find(leg.from), world.find(leg.to), leg.kind, place => trustedPoint(place, { atlas, world, packHas }));
}
