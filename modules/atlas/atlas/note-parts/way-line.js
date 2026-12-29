// The narrator's line of the way to a far place just named (owner, 23 Dec: asked the way to Bluewatch before the party set out, the narrator knew only the
// roads that leave the town and made one up): the stops a trip there would have, in order, by the trip's own planner (trip-parts/plan.js). Pure.

import { mapSettings } from '../../places.js';
import { durationText } from '../../routes.js';
import { packRegions } from '../anchor.js';
import { OPEN_ROAD, openRoad } from '../open-road.js';
import { parentOf } from '../parent.js';
import { townOf } from '../travel.js';
import { modeWords, planTrip, startOf, tripOf } from '../trip.js';
import { startNode } from '../trip-start.js';
import { partyPace } from '../trip-parts/pace.js';
import { namedPlaces } from './named-places.js';

/** The line's room in tokens (characters / 4), after the routes in the atlas's tail. */
export const WAY_TAIL_BUDGET = 90;
const MAX_CHARS = WAY_TAIL_BUDGET * 4;
const MOST_WAYS = 2;
// Ways worked out to choose those from: one may hold another.
const MOST_PLANS = 5;
// A road the reader may not know of; a trip would take it, so no way round it is told either.
const UNKNOWN_ROAD = /\b(?:hidden|secret)\b/;

// The town a place is part of, up to the outermost; a place in none is its own.
function outermost(world, place) {
    const seen = new Set();
    let at = place;
    while (at && !seen.has(at.id)) {
        seen.add(at.id);
        const up = at.parent ? world.find(at.parent) : parentOf(at.name, world)?.parent ?? null;
        if (!up) break;
        at = up;
    }
    return at.id;
}

// How a leg goes when not by the way's own mode: "by ship", "by ferry", "by air"; '' for the rest.
const legBy = (plan, n, mode) => (plan.modes[n] === mode ? '' : /\bferry\b/.test(plan.legs[n].kind) ? 'by ferry' : modeWords(plan.modes[n]));

// "6 more stops (2 by ship)": the stops left out, with those reached by water or air.
function leftOut(bys) {
    const other = [...new Set(bys.filter(Boolean))].map(by => (bys.length === 1 ? by : `${bys.filter(each => each === by).length} ${by}`));
    return `${bys.length} more ${bys.length === 1 ? 'stop' : 'stops'}${other.length ? ` (${other.join(', ')})` : ''}`;
}

// `{ text, stops }`: "Varnhold Watch 2 days, then Gull Port by ship 3.5 days, then …; 17 days in all" within `room`, and the names of the stops it tells before the end: the first
// stops and the end stay, the ones between are counted. '' when not even that fits.
function stopsText(plan, mode, unit, room) {
    const bys = plan.legs.map((_, n) => legBy(plan, n, mode));
    const stops = plan.legs.map((leg, n) => `${leg.to} ${bys[n] ? `${bys[n]} ` : ''}${durationText(leg.days, unit)}`);
    const all = `; ${durationText(plan.days, unit)} in all`;
    for (let first = stops.length - 1; first >= 1; first -= 1) {
        const out = bys.slice(first, -1);
        const text = [...stops.slice(0, first), ...(out.length ? [leftOut(out)] : []), stops.at(-1)].join(', then ') + all;
        if (text.length <= room) return { text, stops: plan.legs.slice(0, first).map(leg => leg.to) };
    }
    return { text: '', stops: [] };
}

// The ways to tell, in the order asked: one whose end is a stop another way tells is left to that one, which takes its turn.
function apart(ways) {
    const told = [];
    for (const way of ways) {
        if (told.some(({ stops }) => stops.includes(way.goal.name))) continue;
        const inside = told.filter(({ goal }) => way.stops.includes(goal.name));
        if (inside.length) told.splice(told.indexOf(inside[0]), 1, way);
        else told.push(way);
        for (const old of inside.slice(1)) told.splice(told.indexOf(old), 1);
    }
    return told.slice(0, MOST_WAYS);
}

/**
 * "The way from Shorn to Bluewatch Village by wagon, by these stops in this order and no other road: Varnhold Watch 2 days, then Wolfmere Outpost 3.5 days, …; 17 days in all."
 * or '': for at most two places `said` names (the reader's message before the last reply) that no single road joins to where the party is and that have a known way.
 * One joined by a single road with no town beside it: "The way from Bluewatch Village to Auvoth on foot: straight there, no town or outpost on the way, 4 days."
 * A place that is a stop of another way told is not told on its own. At the pace of the trip that is on, else the party's own.
 * Not for a name of one word that only starts a sentence, a place in the same town, a hidden one or a way through one or by a hidden road, another plane, a point the map guessed (`pointOf(place)` null), or a stop
 * still ahead on the trip that is on, `trip` (trip.js tripView's, or null; the trip's own line tells it). `here`: the scene's place name; `now`: the story minute, null when trips are off;
 * `people`: the names that mean a person (people-names.js).
 */
export function wayLine(world, here, said, { atlas, pack, query = null, map, pointOf, now = null, trip = null, people = null }) {
    const named = namedPlaces(world, said, people).filter(({ place, opens }) => !opens && !place.hidden);
    if (!named.length) return '';
    const at = startOf(atlas, now, here);
    if (!at) return '';
    // (as a trip starts, trip-capture.js; a spot with no road of its own by its town's name)
    const own = at.road ? null : startNode(world, pack, at.node, packRegions(query));
    const start = own && (townOf(world, own) ?? own);
    const near = at.road ? world.find(at.road.from) : start;
    if (!near) return '';
    const modern = mapSettings(map).era === 'modern';
    const { mode, pace } = (trip && tripOf(atlas)) || partyPace(query, modern);
    const unit = modern ? 'hour' : 'day';
    const ahead = new Set((trip?.legs ?? []).filter(leg => leg.state !== 'done').map(leg => leg.to));
    const home = at.road ? null : outermost(world, near);
    const goals = new Map();
    const straight = [];
    for (const { place } of named) {
        const goal = townOf(world, place) ?? place;
        const guessed = Number.isFinite(goal.x) && !pointOf(goal);
        if (goals.has(goal.id) || goal.id === start?.id || goal.hidden || guessed || (goal.layer || '') !== (near.layer || '') || ahead.has(goal.name) || ahead.has(place.name) || outermost(world, goal) === home) continue;
        if (start && world.routes.some(route => (route.from === start.id && route.to === goal.id) || (route.to === start.id && route.from === goal.id))) { straight.push(goal); continue; }
        goals.set(goal.id, goal);
    }
    const from = at.road ? `the road between ${at.road.from} and ${at.road.to}` : start.name;
    const opening = goal => `The way from ${from} to ${goal.name} ${modeWords(mode)}, by these stops in this order and no other road: `;
    // (the first of two leaves the second some room)
    const firstRoom = Math.round(MAX_CHARS * 0.7);
    const planTo = goal => planTrip(world, { from: at.road ? { road: at.road } : { node: start.id }, to: goal.id, mode, pace: mode === 'ride' ? pace : null, modern, at: 0, rest: true });
    const found = [];
    for (const goal of goals.values()) {
        const plan = planTo(goal);
        if (plan.error || plan.legs.length < 2 || plan.legs.some(leg => UNKNOWN_ROAD.test(leg.kind) || world.find(leg.to)?.hidden)) continue;
        found.push({ goal, plan, stops: stopsText(plan, mode, unit, firstRoom - opening(goal).length - 1).stops });
        if (found.length === MOST_PLANS) break;
    }
    const ways = apart(found);
    let text = '';
    ways.forEach(({ goal, plan }, n) => {
        const head = text ? `${text} · To ${goal.name}: ` : opening(goal);
        const stops = stopsText(plan, mode, unit, (n === 0 && ways.length > 1 ? firstRoom : MAX_CHARS) - head.length - 1).text;
        if (stops) text = head + stops;
    });
    // (then the places one road away, in the room left)
    const lines = text ? [`${text}.`] : [];
    for (const goal of straight.slice(0, MOST_WAYS - ways.length)) {
        const plan = planTo(goal);
        if (plan.error || plan.legs.length !== 1 || UNKNOWN_ROAD.test(plan.legs[0].kind) || ways.some(({ stops }) => stops.includes(goal.name)) || !openRoad(world, start, goal, plan.legs[0].kind, pointOf)) continue;
        const line = `The way from ${from} to ${goal.name} ${modeWords(mode)}: ${OPEN_ROAD}, ${durationText(plan.days, unit)}.`;
        if ([...lines, line].join(' ').length <= MAX_CHARS) lines.push(line);
    }
    return lines.join(' ');
}
