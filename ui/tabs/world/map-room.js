// Says how far the map must be zoomed in for a town to fan: its fan and the camps drawn round it clear of, and nearer than, every other place; and how far for the places to lie true to scale. The one source for the layout, the closest zoom and the opening view. Pure.
import { growthOf, membersOf } from './map-grow.js';
import { fanOf } from './map-hang.js';
import { outerPx, placeOutside } from './map-outside.js';
import { zoomLimits } from './map-view.js';

const EDGE_PX = 12;      // px kept between a fan and the map's edge
const GAP_PX = 30;       // px between two towns' outermost dots
const INSIDE = 1.02;     // the closest zoom and the opening view lie this much inside the zoom that fans a town
const DEEPEST = 60;      // a town fans at most this many times closer than the places alone ask for: two towns nearer than that fan regardless
const APART_PX = 48;     // px between the two nearest known places at the closest zoom, so each can be tapped
const FINEST = 20000;    // two places nearer than this part of the fold measure (25 m on a map of a land) do not draw the zoom any closer
const FAR_OUT = 4;       // no town fans in a view wider than this many times the fold measure
const ALONE = 1.05;      // the rooms of a camp with no town fan within this many times the fold measure
const TINY = 1e-6;       // map units: nearer than this is the same point
const HALVINGS = 24;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const cache = new WeakMap();   // groups → { key, room }: one box at a time

/**
 * The room on a map W × H px for `places` folded as `groups` (map-groups.js groupPlaces): `{ homes: Map town id → its places out of town, nearest first, home: Map place
 * id → the town it is nearest to, fan(p) → fanOf's answer, fansAt: Map town id → the px per unit from which it fans, fansBy: the width of the view in which every town fans,
 * closest: the closest view's width, there every known place lies true to scale and apart, opens(p, scale): p's own places are fanned, grow(p) → how its fan grows (map-grow.js), cap(town, units) }`.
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
  const fansBy = Math.min(min, W / (Math.max(0, ...fansAt.values()) * INSIDE));
  // The px per unit from which a place with its own places (a town, or a camp with its rooms) shows them spread out.
  const from = p => Math.max(W / (min * FAR_OUT), fansAt.get(p.outside ? home.get(p.id)?.id : p.id) ?? W / (min * ALONE));
  const most = (APART_PX * FINEST) / min;
  const members = new Map();
  for (const p of places) {
    if (!groups.subs.has(p.id) && !fansAt.has(p.id)) continue;
    const { at, up } = groups.subs.has(p.id) ? fan(p) : { at: new Map(), up: new Map() };
    const scale = from(p), truly = q => ({ x: q.x - p.x, y: q.y - p.y });
    const camps = placeOutside(p, homes.get(p.id) ?? [], { scale, reach: reach(p), size: reach });
    members.set(p.id, membersOf([
      ...(groups.subs.get(p.id) ?? []).map(q => ({ id: q.id, up: up.get(q.id), fan: at.get(q.id), truly: truly(q), guessed: q.guessed === true })),
      ...camps.map(c => ({ id: c.place.id, fan: { x: (c.x - p.x) * scale, y: (c.y - p.y) * scale }, truly: truly(c.place), guessed: c.place.guessed === true, camp: true })),
    ]));
  }
  // How close the known places of one town ask for; a guess asks for nothing.
  const asks = new Map();
  const apart = APART_PX / Math.max(min / FINEST, nearest(places.filter(p => !p.guessed)));
  for (const [id, list] of members) {
    const known = list.filter(m => !m.guessed && m.least < Infinity);
    if (known.length) asks.set(id, Math.min(most, Math.max(apart, from(byId(places, id)) * 2, ...known.map(m => m.least))));
  }
  const closest = Math.min(fansBy, W / (Math.max(apart, ...asks.values()) * INSIDE));
  const grown = new Map();
  const grow = p => {
    if (!grown.has(p.id)) grown.set(p.id, growthOf(members.get(p.id), { from: from(p), to: asks.get(p.id) ?? W / closest / INSIDE }));
    return grown.get(p.id);
  };
  const opens = (p, scale) => members.has(p.id) && scale >= from(p) * (1 - 1e-9);
  const cap = (town, far) => towns.reduce((best, q) => { const d = dist(q, town); return d > far && d < best ? d : best; }, Infinity);
  const room = { homes, home, fan, fansAt, fansBy, closest, opens, grow, cap };
  cache.set(groups, { key, room });
  return room;
}

const byId = (places, id) => places.find(p => p.id === id);

// The least distance between two of `places` that are not on one point (found along x, so a whole land is quick).
function nearest(places) {
  const row = [...places].sort((a, b) => a.x - b.x);
  let best = Infinity;
  for (let i = 0; i < row.length; i += 1) {
    for (let j = i + 1; j < row.length && row[j].x - row[i].x < best; j += 1) {
      const d = dist(row[i], row[j]);
      if (d > TINY && d < best) best = d;
    }
  }
  return best;
}

/** The px per unit at which the map opens on a town that fans from `fansAt`: a little inside, so the two never disagree. */
export const openScale = fansAt => fansAt * INSIDE;
