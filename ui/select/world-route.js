// Turns the world's trip into the Route box view-model: from, to, the travel time of all legs, and the via line; travel types for its chips.
import { timeWords } from '../tabs/world/trip.js';

/** The travel types the Route box offers, in the order the chips show them. */
export const TRAVEL_TYPES = Object.freeze(['On foot', 'Horse', 'Cart', 'Boat']);

/** The stops between the first and last leg as "via A, B", or '' with none; a leg note that starts "by " (the road) leads the line. */
export function viaLine(trip, names = new Map()) {
  const legs = Array.isArray(trip?.legs) ? trip.legs : [];
  const stops = legs.slice(0, -1).map(leg => names.get(leg.to) ?? leg.to).filter(Boolean);
  const road = /^by /.test(String(legs[0]?.note ?? '')) ? String(legs[0].note) : '';
  return [road, stops.length ? `via ${stops.join(', ')}` : ''].filter(Boolean).join(', ');
}

/**
 * Route view-model from `trip` (world.trip) and `names` (place id to name): { fromId, toId, from, to, time, via, travel, state }; null without legs.
 * `time` is the words for the summed leg minutes; `travel` is the trip's mode when it is a travel type, else 'On foot'.
 */
export function routeView(trip, names = new Map()) {
  const legs = Array.isArray(trip?.legs) ? trip.legs : [];
  if (!legs.length) return null;
  const first = legs[0];
  const last = legs[legs.length - 1];
  const minutes = legs.reduce((sum, leg) => sum + (Number(leg.minutes) || 0), 0);
  const mode = TRAVEL_TYPES.find(type => type.toLowerCase() === String(trip.mode ?? '').toLowerCase());
  return {
    fromId: first.from,
    toId: last.to,
    from: names.get(first.from) ?? first.from,
    to: names.get(last.to) ?? last.to,
    time: timeWords(minutes),
    via: viaLine(trip, names),
    travel: mode ?? 'On foot',
    state: trip.state ?? null,
  };
}
