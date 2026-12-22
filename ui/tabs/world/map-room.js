// Says how far the map must be zoomed in for a town to fan: its fan and the camps drawn round it clear of, and nearer than, every other place. The one source for the layout, the closest zoom and the opening view. Pure.
import { fanOf } from './map-hang.js';
import { outerPx } from './map-outside.js';
import { zoomLimits } from './map-view.js';

const EDGE_PX = 12;      // px kept between a fan and the map's edge
const GAP_PX = 30;       // px between two towns' outermost dots
const INSIDE = 1.02;     // the closest zoom and the opening view lie this much inside the zoom that fans a town
const DEEPEST = 60;      // the closest zoom is at most this many times closer than the places alone ask for: two towns nearer than that fan regardless
const HALVINGS = 24;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const cache = new WeakMap();   // groups → { key, room }: one box at a time

/**
 * The room on a map W × H px for `places` folded as `groups` (map-groups.js groupPlaces): `{ homes: Map town id → its places out of town, nearest first, home: Map place
 * id → the town it is nearest to, fan(p) → fanOf's answer, fansAt: Map town id → the px per unit from which it fans, closest: the closest view's width, cap(town, units) }`.
 * `cap`: how far off the nearest town is that lies farther from `town` than `units`.
 */
export function roomOf(places, groups, W, H) {
  const key = `${Math.round(W)}x${Math.round(H)}`;
  const kept = cache.get(groups);
  if (kept?.key === key) return kept.room;
  const min = zoomLimits(places).min;
  const towns = places.filter(p => !groups.parent.has(p.id) && !p.outside);
  const home = new Map();
  const homes = new Map();
  for (const p of places) {
    if (!p.outside || groups.parent.has(p.id)) continue;
    const near = towns.reduce((best, q) => (!best || dist(q, p) < dist(best, p) ? q : best), null);
    if (!near) continue;
    home.set(p.id, near);
    homes.set(near.id, [...(homes.get(near.id) ?? []), p]);
  }
  for (const [id, camps] of homes) camps.sort((a, b) => dist(a, home.get(a.id)) - dist(b, home.get(b.id)) || (a.id < b.id ? -1 : 1)) && homes.set(id, camps);
  const fan = p => fanOf(p, groups.subs.get(p.id), Math.round(W / 2) - EDGE_PX, Math.round(H / 2) - EDGE_PX);
  const reach = p => (groups.subs.has(p.id) ? fan(p).reach : 0);
  // What each town takes at a scale; most take nothing.
  const units = new Map(towns.filter(t => groups.subs.has(t.id) || homes.has(t.id)).map(t => [t.id, { reach: reach(t), camps: (homes.get(t.id) ?? []).map(c => ({ far: dist(c, t), size: reach(c) })) }]));
  const outer = (id, scale) => { const u = units.get(id); return u ? outerPx(u.reach, u.camps, scale) : 0; };
  const deepest = (W * DEEPEST) / min;
  const fansAt = new Map();
  for (const town of towns) {
    if (!groups.subs.has(town.id) && !homes.get(town.id)?.some(c => groups.subs.has(c.id))) continue;
    const others = towns.filter(q => q !== town).map(q => ({ id: q.id, far: dist(q, town) }));
    const clear = scale => { const mine = outer(town.id, scale); return others.every(q => q.far * scale >= mine + outer(q.id, scale) + GAP_PX); };
    let lo = 0, hi = deepest;
    if (clear(hi)) for (let i = 0; i < HALVINGS; i += 1) { const mid = (lo + hi) / 2; if (clear(mid)) hi = mid; else lo = mid; }
    fansAt.set(town.id, hi);
  }
  const closest = Math.min(min, W / (Math.max(0, ...fansAt.values()) * INSIDE));
  const cap = (town, far) => towns.reduce((best, q) => { const d = dist(q, town); return d > far && d < best ? d : best; }, Infinity);
  const room = { homes, home, fan, fansAt, closest, cap };
  cache.set(groups, { key, room });
  return room;
}

/** The px per unit at which the map opens on a town that fans from `fansAt`: a little inside, so the two never disagree. */
export const openScale = fansAt => fansAt * INSIDE;
