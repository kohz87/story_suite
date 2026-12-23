// The narrator's line of the way to a far place just named (owner, 23 Dec: asked the way to Bluewatch before the party set out, the narrator knew only the
// roads that leave the town and made one up): the stops a trip there would have, in order, by the trip's own planner (trip-parts/plan.js). Pure.

import { mapSettings } from '../../places.js';
import { durationText } from '../../routes.js';
import { packRegions } from '../anchor.js';
import { parentOf } from '../parent.js';
import { townOf } from '../travel.js';
import { modeWords, planTrip, startOf } from '../trip.js';
import { startNode } from '../trip-start.js';
import { partyPace } from '../trip-parts/pace.js';
import { namedPlaces } from './named-places.js';

/** The line's room in tokens (characters / 4), after the routes in the atlas's tail. */
export const WAY_TAIL_BUDGET = 90;
const MAX_CHARS = WAY_TAIL_BUDGET * 4;
const MOST_WAYS = 2;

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

// "Varnhold Watch 2 days, then Wolfmere Outpost 3.5 days, then …; 17 days in all" within `room`: the first stops and the end stay, the ones between are counted. '' when not even that fits.
function stopsText(plan, unit, room) {
    const stops = plan.legs.map(leg => `${leg.to} ${durationText(leg.days, unit)}`);
    const all = `; ${durationText(plan.days, unit)} in all`;
    for (let first = stops.length - 1; first >= 1; first -= 1) {
        const out = stops.length - 1 - first;
        const text = [...stops.slice(0, first), ...(out ? [`${out} more ${out === 1 ? 'stop' : 'stops'}`] : []), stops.at(-1)].join(', then ') + all;
        if (text.length <= room) return text;
    }
    return '';
}

/**
 * "The way from Shorn to Bluewatch Village by wagon, by these stops in this order and no other road: Varnhold Watch 2 days, then Wolfmere Outpost 3.5 days, …; 17 days in all."
 * or '': for at most two places `said` names (the reader's message before the last reply) that no single road joins to where the party is and that have a known way.
 * Not for a place in the same town, a hidden one or a way through one, another plane, a point the map guessed (`pointOf(place)` null), or a stop
 * still ahead on the trip that is on, `trip` (trip.js tripView's, or null; the trip's own line tells it). `here`: the scene's place name; `now`: the story minute, null when trips are off.
 */
export function wayLine(world, here, said, { atlas, pack, query = null, map, pointOf, now = null, trip = null }) {
    const named = namedPlaces(world, said).filter(({ place, sure }) => sure && !place.hidden);
    if (!named.length) return '';
    const at = startOf(atlas, now, here);
    if (!at) return '';
    // (as a trip starts, trip-capture.js; a spot with no road of its own by its town's name)
    const own = at.road ? null : startNode(world, pack, at.node, packRegions(query));
    const start = own && (townOf(world, own) ?? own);
    const near = at.road ? world.find(at.road.from) : start;
    if (!near) return '';
    const modern = mapSettings(map).era === 'modern';
    const { mode, pace } = partyPace(query, modern);
    const unit = modern ? 'hour' : 'day';
    const ahead = new Set((trip?.legs ?? []).filter(leg => leg.state !== 'done').map(leg => leg.to));
    const home = at.road ? null : outermost(world, near);
    const goals = new Map();
    for (const { place } of named) {
        const goal = townOf(world, place) ?? place;
        const guessed = Number.isFinite(goal.x) && !pointOf(goal);
        if (goals.has(goal.id) || goal.id === start?.id || goal.hidden || guessed || (goal.layer || '') !== (near.layer || '') || ahead.has(goal.name) || ahead.has(place.name) || outermost(world, goal) === home) continue;
        if (start && world.routes.some(route => (route.from === start.id && route.to === goal.id) || (route.to === start.id && route.from === goal.id))) continue;
        goals.set(goal.id, goal);
    }
    const ways = [];
    for (const goal of goals.values()) {
        const plan = planTrip(world, { from: at.road ? { road: at.road } : { node: start.id }, to: goal.id, mode, pace: mode === 'ride' ? pace : null, modern, at: 0, rest: true });
        if (plan.error || plan.legs.length < 2 || plan.legs.some(leg => world.find(leg.to)?.hidden)) continue;
        ways.push({ goal, plan });
        if (ways.length === MOST_WAYS) break;
    }
    if (!ways.length) return '';
    const from = at.road ? `the road between ${at.road.from} and ${at.road.to}` : start.name;
    let text = '';
    ways.forEach(({ goal, plan }, n) => {
        const head = text ? `${text} · To ${goal.name}: ` : `The way from ${from} to ${goal.name} ${modeWords(mode)}, by these stops in this order and no other road: `;
        // (the first of two leaves the second some room)
        const stops = stopsText(plan, unit, (n === 0 && ways.length > 1 ? Math.round(MAX_CHARS * 0.7) : MAX_CHARS) - head.length - 1);
        if (stops) text = head + stops;
    });
    return text && `${text}.`;
}
