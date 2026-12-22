// Draws the places out of town (a camp off the road) apart from the towns: one too near a town to read is moved out along its true bearing, clear of the town's dot or its ring. Only where it is drawn changes. Pure.

const CLEAR_PX = 30;    // px between two dots, so one's 24 px tap circle never covers the other's dot
const RING_OUT_PX = 34; // px from a fanned ring to a place outside it
const STEP_PX = 6;
const STEPS = 16;      // never farther than this from its true bearing's first spot: on a crowded, zoomed-out map it covers a dot rather than drift away
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Where each place of `outside` is drawn: `[{ place, x, y }]`, nearest to its town first. `marks`: what is drawn already, `[{ x, y, ring, hub }]` (`ring`: px of its
 * fan, 0 when it has none; `hub`: false for a dot on a fan). `reach(place)`: the px the place's own fan takes. A place farther than the clearance stays where
 * it is; one moved goes on outward until it covers nothing, and so does one that another out-of-town place would cover at any zoom (closer than `never` units).
 */
export function placeOutside(outside, marks, scale, never, reach = () => 0) {
  const hubs = marks.filter(m => m.hub);
  const need = (m, p) => (m.ring ? m.ring + RING_OUT_PX : CLEAR_PX) + reach(p);
  const rows = outside.map(place => {
    // The town it is most inside the clearance of; else the nearest, whose bearing it keeps when another place pushes it.
    let hub = null;
    let short = -Infinity;
    for (const m of hubs) {
      const by = need(m, place) - dist(place, m) * scale;
      if (by > short) { hub = m; short = by; }
    }
    return { place, hub, moved: short > 0, far: hub ? dist(place, hub) * scale : 0 };
  }).sort((a, b) => a.far - b.far);
  const done = [];
  for (const { place, hub, moved, far } of rows) {
    const r0 = hub && moved ? need(hub, place) : far;
    const d = hub ? dist(place, hub) : 0;
    // (on the town's very point, or with no town at all: straight up)
    const [ux, uy] = d > 1e-9 ? [(place.x - hub.x) / d, (place.y - hub.y) / d] : [0, -1];
    const base = hub ?? place;
    const spot = r => ({ x: base.x + (ux * r) / scale, y: base.y + (uy * r) / scale });
    const covers = (at, isMoved) => done.some(o => (isMoved || o.moved || dist(o.place, place) <= never) && dist(o, at) * scale < CLEAR_PX + reach(place) + reach(o.place) - 1e-6)
      || (isMoved && marks.some(m => dist(m, at) * scale < (m.ring ? m.ring : 0) + CLEAR_PX + reach(place) - 1e-6));
    let at = moved ? spot(r0) : { x: place.x, y: place.y };
    let shifted = moved;
    if (covers(at, moved)) {
      for (let i = 1; i <= STEPS; i += 1) {
        const next = spot(r0 + i * STEP_PX);
        if (!covers(next, true)) { at = next; shifted = true; break; }
      }
    }
    done.push({ place, ...at, moved: shifted });
  }
  return done.map(({ place, x, y }) => ({ place, x, y }));
}
