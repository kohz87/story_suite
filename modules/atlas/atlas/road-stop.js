// Where a new stop on the road lies when the story gives no distance (owner, 31 Dec: camps on the way south were guessed beside the last place, off to the side of the road): on the line of
// the trip's leg, as far along as the story time says and never behind the last stop. A guess, worked out before the visit and sent in it (`road`), so a replay keeps the point. Pure.

import { isOver } from './trip-parts/status.js';
import { positionOf, tripOf } from './trip-parts/state.js';

const STREET = /^street$/i;
// The least km a stop lies from either end of the leg, and beyond the last stop.
const END_KM = 2;
const STEP_KM = 3;
// A place this near the line, as a part of the leg's length, is a stop on it.
const BESIDE = 0.1;

const pointOf = place => (Number.isFinite(place?.x) && Number.isFinite(place?.y) ? place : null);
const round = value => Math.round(value * 1000) / 1000;
const partOf = (place, end) => place.id === end.id || place.parent === end.id || place.name.startsWith(`${end.name} / `);

// The leg travelled at story minute `now` and the km done on it. The streets out of the first town take no time off the road: the first stop is a stop on the road already.
function underWay(trip, now) {
    const first = trip.legs.findIndex(leg => !STREET.test(leg.kind ?? ''));
    if (first < 0) return null;
    const road = trip.legs[first];
    const pos = positionOf(trip, now < road.arrive ? Math.min(road.arrive - 1, now + road.start - trip.legs[0].start) : now);
    return STREET.test(pos.leg.kind ?? '') || !(pos.of > 0) ? null : { leg: pos.leg, along: pos.along, of: pos.of };
}

/** The point `{ x, y }` of a new stop at story minute `now` in the joined `world`, or null when no trip is on or its leg has no points. `here`: the scene's place name; `last`: the id of the place before it (atlas.here). */
export function roadStop(atlas, world, { now, here = '', last = null }) {
    const trip = Number.isSafeInteger(now) ? tripOf(atlas) : null;
    const way = trip && !isOver(trip, now, here) ? underWay(trip, now) : null;
    if (!way) return null;
    const from = pointOf(world.find(way.leg.from)), to = pointOf(world.find(way.leg.to));
    if (!from || !to || (from.layer || '') !== (to.layer || '')) return null;
    const dx = to.x - from.x, dy = to.y - from.y;
    const long = Math.hypot(dx, dy);
    if (!long) return null;
    let done = way.along / way.of;
    const was = last ? pointOf(world.find(last)) : null;
    if (was && !partOf(was, from) && !partOf(was, to)) {
        const at = ((was.x - from.x) * dx + (was.y - from.y) * dy) / (long * long);
        const off = Math.abs((was.x - from.x) * dy - (was.y - from.y) * dx) / long;
        if (at > 0 && at < 1 && off <= BESIDE * long) done = Math.max(done, at + STEP_KM / way.of);
    }
    const end = Math.min(0.5, END_KM / way.of);
    done = Math.min(1 - end, Math.max(end, done));
    return { x: round(from.x + dx * done), y: round(from.y + dy * done) };
}
