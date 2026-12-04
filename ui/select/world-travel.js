// Adds the Route box and the Nearby list to the World view-model: the destination (the one asked for, else the planned journey's, else the nearest) and their travel times.

import { routeBetween, timesOnFoot } from './world-route.js';
import { nearestPlaces, youHere } from './world-nearby.js';

const NEARBY = 3;

// With nothing near on the map (a story place has no position): the places the atlas can walk to from `from`, shortest first.
function byRoad(read, places, from, map) {
  if (!from) return [];
  return places.filter(place => place.id !== from.id)
    .map(place => ({ place, days: read('atlas.travel', { from: from.id, to: place.id, mode: 'foot', map })?.days }))
    .filter(row => Number.isFinite(row.days))
    .sort((a, b) => a.days - b.days || String(a.place.name).localeCompare(String(b.place.name)))
    .slice(0, NEARBY)
    .map(row => row.place);
}

/**
 * `world` (selectWorld's view-model) with `route` (routeBetween, or null) and `nearby` [{ id, name, time? }]. `args.to` is the place id the reader picked on
 * the World tab; without it the route goes to the journey in `world.trip`, else to the nearest place. Nothing here changes the story.
 */
export function withTravel(read, world, args = {}) {
  const places = [...world.places, ...(world.unmapped ?? [])];
  const here = youHere(world.places) ?? youHere(world.unmapped);
  const map = world.kmPerUnit ? { kmPerUnit: world.kmPerUnit } : null;
  const mapped = nearestPlaces(world.places, here?.id ?? null, NEARBY);
  const near = mapped.length ? mapped : byRoad(read, places, here, map);
  const find = id => places.find(place => place.id === id && place.id !== here?.id) ?? null;
  const to = find(args?.to) ?? find(world.trip?.placeIds?.at(-1)) ?? find(near[0]?.id);
  return { ...world, route: routeBetween(read, { from: here, to, places, map }), nearby: timesOnFoot(read, near, here?.id ?? null, map) };
}
