// Parses and applies route and landmark change lines for the atlas.

import { mapSettings, parseLocation } from '../../places.js';
import {
    MAX_NAME, cleanName, cleanWord, findPlace, keyOf, newId, routesBetween,
} from '../domain.js';
import { packPlace, packWorld } from '../world.js';
import { lateLandmark, tellGuessed } from './late-landmark.js';
import { MAX_PLACES, MAX_ROUTES, NEW_PER_REPLY } from './limits.js';
import { ensurePlace } from './places.js';
import { inMetric } from './told-distance.js';
import { sameButThe } from '../the-name.js';
import { MAX_TOLD, tellPlace } from './told-place.js';
import { placeTold, routeKm, toldAt, wayOf } from './told-point.js';
import { asText, isFineWay, queryOf } from './shared-helpers.js';

const ARROW = /\s*(?:→|⟶|➔|->|=>)\s*/u;
const AMOUNT = /^(\d+(?:\.\d+)?)\s*(h|hrs?|hours?|d|days?)?$/i;

// The reply a story line comes from: its record ID (ctx.carrier.sid, which stays with it when an earlier
// message is deleted), else its "index:swipe" key; null outside a reply's capture.
function replyOf(ctx) {
    const carrier = ctx?.carrier;
    if (ctx?.cause !== 'story' || !carrier || typeof carrier !== 'object') return null;
    for (const value of [carrier.sid, carrier.key]) if (typeof value === 'string' && value && value.length <= MAX_NAME) return value;
    return null;
}

// The packs' places and routes, read once per reply's capture rather than once per line (each query
// gives a copy): kept while the lines of one reply follow one another (the same reply and text, later
// lines, later receipts), read again otherwise.
let packCache = null;
function packWorldFor(ctx, line) {
    const reply = replyOf(ctx);
    const index = Number.isSafeInteger(line?.index) ? line.index : -1;
    const rev = Number.isSafeInteger(ctx?.rev) ? ctx.rev : -1;
    const text = typeof ctx?.chat?.reply === 'string' ? ctx.chat.reply : null;
    const cached = packCache;
    if (reply && cached && cached.reply === reply && cached.text === text && index > cached.index && rev > cached.rev) {
        packCache = { ...cached, index, rev };
        return cached.world;
    }
    const world = packWorld(queryOf(ctx));
    packCache = reply ? { reply, text, index, rev, world } : null;
    return world;
}

/**
 * Why `adding` more places and `routes` more routes do not fit (one reply's NEW_PER_REPLY, the atlas's
 * MAX_PLACES and MAX_ROUTES), or ''. A reply's own are counted by `made` (domain.js).
 */
function noRoom(atlas, reply, { places = 0, routes = 0 }) {
    const count = (table, extra) => {
        if (!extra) return { all: 0, mine: 0 };
        const list = Object.values(atlas[table]);
        return { all: list.length + extra, mine: reply ? list.filter(entry => entry?.made === reply).length + extra : 0 };
    };
    const p = count('places', places);
    const r = count('routes', routes);
    if (p.mine > NEW_PER_REPLY) return `one reply adds at most ${NEW_PER_REPLY} new places to the map`;
    if (r.mine > NEW_PER_REPLY) return `one reply adds at most ${NEW_PER_REPLY} new routes to the map`;
    if (p.all > MAX_PLACES) return `the map keeps at most ${MAX_PLACES} places`;
    if (r.all > MAX_ROUTES) return `the map keeps at most ${MAX_ROUTES} routes`;
    return '';
}

// Whether `name` is a place the atlas has (by its name or the pack's name for it).
const onMap = (atlas, pack, name) => Boolean(findPlace(atlas, name) ?? findPlace(atlas, packPlace(pack, name)?.name));

// The `days:` / `hours:` labels as the line says them, each in its own unit (`{ days, hours }`, undefined when not given), or `{ error }`.
function readTime(labels = {}) {
    const read = (value, unit) => {
        if (value === undefined) return { value: undefined };
        const match = asText(value).trim().match(AMOUNT);
        if (!match) return { error: `"${unit}: ${value}" is not a number of ${unit}.` };
        const said = match[2]?.toLowerCase() ?? '';
        const amount = Number(match[1]);
        const inUnit = said.startsWith('d') ? 'days' : said.startsWith('h') ? 'hours' : unit;
        return { value: inUnit === unit ? amount : unit === 'days' ? amount / 24 : amount * 24 };
    };
    const days = read(labels?.days, 'days');
    const hours = read(labels?.hours, 'hours');
    return days.error || hours.error ? { error: days.error ?? hours.error } : { days: days.value, hours: hours.value };
}

/** A whole-number route time from `days:` / `hours:` labels: `{ time }` (maybe `{}`) or `{ error }`. */
export function routeTime(labels = {}) {
    const said = readTime(labels);
    if (said.error) return { error: said.error };
    if (said.days === undefined && said.hours === undefined) return { time: {} };
    const total = (said.days ?? 0) * 24 + (said.hours ?? 0);
    if (!(total > 0)) return { error: 'A route takes some time: give hours or days above 0.' };
    const whole = [said.days, said.hours].every(value => value === undefined || Number.isInteger(value));
    if (!whole) return { time: { hours: Math.max(1, Math.round(total)) } };
    const time = {};
    if (said.days) time.days = said.days;
    if (said.hours) time.hours = said.hours;
    return { time };
}

/** "2 h", "1 day", "1 day 6 h" for a route's own time ('' when none). */
export function routeTimeText(route) {
    const parts = [];
    if (route?.days) parts.push(`${route.days} ${route.days === 1 ? 'day' : 'days'}`);
    if (route?.hours) parts.push(`${route.hours} h`);
    return parts.join(' ');
}

// Whether the reply's rules read `text`'s way: one between two of the eight ("south-southwest") only with the mark `fineWays`.
const fineOr = (ctx, text) => Boolean(ctx.carrier?.rules?.includes('fineWays')) || !isFineWay(text);

function lineText(line) {
    const labels = Object.entries(line?.labels ?? {}).map(([label, value]) => ` | ${label}: ${value}`).join('');
    return `${line?.op ?? ''} ${line?.kind ?? ''} ${line?.name ?? ''}${line?.text ? ` — ${line.text}` : ''}${labels}`.trim();
}

// The map's own name for `name`, a "the" more or less (rule mark `theName`); the scene's place counts, as the map has a new one only at the next message.
function asKnown(ctx, atlas, pack, name) {
    if (!ctx.carrier?.rules?.includes('theName') || onMap(atlas, pack, name)) return name;
    const names = [...Object.values(atlas.places), ...(pack.places ?? []).filter(place => !place.hidden)].map(place => place.name);
    let here = '';
    try { here = cleanName(parseLocation(ctx.query('scene.place', {})?.name ?? '').name); } catch { /* no scene to ask */ }
    return sameButThe(here ? [here, ...names] : names, name);
}

// The two ends a route line names: `A — B`, `A → B`, or `A | to: B`.
function routeEnds(line) {
    let from = cleanName(line?.name);
    let to = cleanName(line?.text) || cleanName(line?.labels?.to);
    if (!to && ARROW.test(from)) [from, to] = from.split(ARROW).map(cleanName);
    return { from, to };
}

/** `route` lines (`+`/`~` a route, `-` a route gone). */
export function applyRouteLine(ctx, line) {
    const op = line?.op;
    if (!['+', '~', '-'].includes(op)) return ctx.fail('INVALID', `"${lineText(line)}": route lines use +, ~ or -.`);
    const ends = routeEnds(line);
    if (!keyOf(ends.from) || !keyOf(ends.to)) return ctx.fail('INVALID', `"${lineText(line)}" needs two places: + route Place — Other Place.`);
    const atlas = ctx.draft('atlas');
    const pack = packWorldFor(ctx, line);
    const [from, to] = [ends.from, ends.to].map(name => asKnown(ctx, atlas, pack, name));
    if (keyOf(from) === keyOf(to)) return ctx.fail('INVALID', `"${lineText(line)}" leads from a place to itself.`);
    const kind = cleanWord(line?.labels?.kind, { lower: true });

    if (op === '-') {
        const a = findPlace(atlas, from) ?? findPlace(atlas, packPlace(pack, from)?.name);
        const b = findPlace(atlas, to) ?? findPlace(atlas, packPlace(pack, to)?.name);
        const gone = a && b ? routesBetween(atlas, a.id, b.id).filter(route => !kind || route.kind === kind) : [];
        if (!gone.length) return ctx.fail('NOT_FOUND', `There is no route between ${from} and ${to} on the map.`);
        for (const route of gone) delete atlas.routes[route.id];
        return { summary: `The way between ${a.name} and ${b.name} is gone.`, narrate: false, data: { removed: gone.map(route => route.id) } };
    }

    const time = routeTime(line?.labels);
    if (time.error) return ctx.fail('INVALID', `"${lineText(line)}": ${time.error}`);
    // A pack world's roads are the pack's: the narrator cannot join two pack places the pack does not join (LF4-6).
    const packA = packPlace(pack, from);
    const packB = packPlace(pack, to);
    if (packA && packB && !(pack.routes ?? []).some(route => [packPlace(pack, route.from)?.key, packPlace(pack, route.to)?.key].sort().join('|') === [packA.key, packB.key].sort().join('|')) && !routesBetween(atlas, findPlace(atlas, packA.name)?.id, findPlace(atlas, packB.name)?.id).length) {
        return ctx.fail('REFUSED', `the pack has no road between ${packA.name} and ${packB.name}, and the story cannot add one between two of its places.`);
    }
    const reply = replyOf(ctx);
    const newPlaces = [from, to].filter(name => !onMap(atlas, pack, name)).length;
    const knownA = findPlace(atlas, from) ?? findPlace(atlas, packPlace(pack, from)?.name);
    const knownB = findPlace(atlas, to) ?? findPlace(atlas, packPlace(pack, to)?.name);
    const already = knownA && knownB ? routesBetween(atlas, knownA.id, knownB.id) : [];
    const newRoute = !(kind ? already.some(entry => entry.kind === kind) : already.length);
    const full = noRoom(atlas, reply, { places: newPlaces, routes: newRoute ? 1 : 0 });
    if (full) return ctx.fail('REFUSED', `${full}.`);
    const made = (entry, created) => {
        if (created && reply) entry.made = reply;
        return entry;
    };
    const joined = [from, to].map(name => ensurePlace(atlas, ctx, pack, name, { discovered: false }));
    const [a, b] = joined.map(end => made(end.place, end.created));
    const between = routesBetween(atlas, a.id, b.id);
    let route = (kind ? between.find(entry => entry.kind === kind) : between[0]) ?? null;
    const created = !route;
    if (created) {
        const id = newId(ctx, 'rt', atlas.routes);
        route = made({ id, from: a.id, to: b.id, kind }, true);
        atlas.routes[id] = route;
    } else route = atlas.routes[route.id];
    if (Object.keys(time.time).length) {
        delete route.days;
        delete route.hours;
        Object.assign(route, time.time);
    }
    const when = routeTimeText(route);
    const what = route.kind || 'route';
    // `way: north`: where the second place lies from the first; it puts a new place (no point the code vouches for) on the map from the
    // other (told-point.js), `km:` or the route's time giving how far.
    const way = fineOr(ctx, line?.labels?.way) ? wayOf(line?.labels?.way) : null;
    const era = mapSettings(typeof ctx.settings === 'function' ? ctx.settings()?.map : undefined).era;
    // (the time as the line says it: a part day kept as clock hours would be walked as road hours)
    const told = readTime(line?.labels);
    const said = Object.keys(time.time).length ? { kind: route.kind, days: told.days ?? 0, hours: told.hours ?? 0 } : route;
    const km = Number(line?.labels?.km) > 0 && Number.isFinite(Number(line.labels.km)) ? Number(line.labels.km) : routeKm(said, era);
    const placed = way && km ? (placeTold(ctx, atlas, pack, b, { from: a.id, way, km }) ? b : placeTold(ctx, atlas, pack, a, { from: b.id, way, km, back: true }) ? a : null) : null;
    return {
        summary: `${created ? 'A' : 'The'} ${what} joins ${a.name} and ${b.name}${when ? ` (${when})` : ''}.${placed ? ` ${placed.name} is on the map.` : ''}`,
        narrate: false,
        data: { route: route.id, created, ...(placed ? { placed: placed.id } : {}) },
    };
}

// `at: 12, 40` (or `[12, 40]`) on a landmark: its coordinates.
function coordsOf(text) {
    const match = asText(text).match(/(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)/);
    return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
}

/** `landmark` lines (`+`/`~`): a place the story describes, with its region, kind and plane. */
export function applyLandmarkLine(ctx, line) {
    const op = line?.op;
    if (op === '-') return ctx.fail('REFUSED', `"${lineText(line)}": places stay on the map; the reader can rename them on the Map.`);
    if (!['+', '~'].includes(op)) return ctx.fail('INVALID', `"${lineText(line)}": landmark lines use + or ~.`);
    const location = parseLocation(line?.name);
    const written = cleanName(location.name);
    if (!keyOf(written)) return ctx.fail('INVALID', `"${lineText(line)}" names no place.`);
    const { at: where, ...rest } = line?.labels ?? {};
    const labels = where === undefined || fineOr(ctx, inMetric(where)) ? line?.labels ?? {} : rest;
    const atlas = ctx.draft('atlas');
    const pack = packWorldFor(ctx, line);
    const name = asKnown(ctx, atlas, pack, written);
    const known = onMap(atlas, pack, name);
    const reply = replyOf(ctx);
    const full = known ? '' : noRoom(atlas, reply, { places: 1 });
    // (mapTells, 30 Dec: the tracking model's, read after the reply: it never changes what the map knows)
    const tells = Boolean(ctx.carrier?.rules?.includes('mapTells'));
    if (tells && ctx.carrier?.assist) return lateLandmark(ctx, atlas, pack, { name, labels, full, reply });
    if (full) return ctx.fail('REFUSED', `${full}.`);
    const aliases = asText(labels.aka ?? labels.alias).split(/\s*[,;]\s*/).map(cleanName).filter(Boolean);
    // A label left out keeps what the place has; one written empty (`| kind: `) clears it.
    const said = (value, options) => (value === undefined || value === null ? undefined : cleanWord(value, options));
    const kind = said(labels.kind, { lower: true });
    // `at: 12 km north of Place`: a new place the story tells the way to, put on the map from that place (told-point.js).
    // (a reply not marked `placeAt` is read as it was when it came: whole words in km only)
    const marked = Boolean(ctx.carrier?.rules?.includes('placeAt'));
    const words = marked ? asText(labels.at).replace(/[[\]<>]/g, '').replace(/\s+/g, ' ').trim() : labels.at;
    const exact = Boolean(ctx.carrier?.rules?.includes('mapWords'));
    const told = marked || /^\s*\d+(?:\.\d+)?\s*km\s/i.test(asText(labels.at)) ? toldAt(exact ? inMetric(words) : words) : null;
    const { place, created } = ensurePlace(atlas, ctx, pack, name, {
        discovered: true,
        region: said(labels.region),
        kind: kind === undefined && !known && !packPlace(pack, name) ? 'landmark' : kind,
        layer: said(labels.plane ?? labels.layer),
        // ("1,650 km south of Place" is a way, not the point 1, 650)
        coords: (marked && told ? null : coordsOf(labels.at)) ?? location.coords,
        aliases,
        overwrite: true,
    });
    if (created && reply) place.made = reply;
    // (30 Dec) a spot in a town the map has only guessed is put where the line says
    if (told && exact && place.parent && place.auto) (tells ? tellGuessed : tellPlace)(ctx, atlas, pack, place, inMetric(words));
    else if (told) placeTold(ctx, atlas, pack, place, { from: told.of, way: told.way, km: told.km, straight: true, loose: marked, words: marked ? (exact ? inMetric(words) : words).slice(0, MAX_TOLD) : '' });
    const about = [place.kind, place.region].filter(Boolean).join(', ');
    return { summary: `${place.name}${about ? ` (${about})` : ''} is on the map.`, narrate: false, data: { place: place.id, created } };
}
