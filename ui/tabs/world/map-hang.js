// Lays out a fanned town: its wards on the ring (map-ring.js) and, near its ward's dot and on its true bearing from it, each spot told from a ward. All in px, so one layout serves every zoom. Pure.
import { ringAngles, ringPx } from './map-ring.js';

const APART_PX = 48;     // px between two dots, so two 24 px tap circles do not cover each other
const LINE_PX = 12;      // px a dot keeps from a line that is not its own
const STEP_PX = 6;
const STEPS = 14;        // how many steps farther out than APART_PX a spot may go
const TURNS = [0, 12, -12, 22, -22].map(deg => (deg * Math.PI) / 180);   // off the true bearing only when it is full
const TURN_COST = 9;     // what the first turn costs: as much as six steps out
const GAPS = [50, 62, 74, 86];   // px between ring dots to try
const ROOMS = [0, 24, 48];       // px added to the ring to try
const RING_COST = 1 / 12;        // a px of ring
const PAST_COST = 1;             // a px the fan reaches past the map's edge
const NO_ROOM = 100;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// How far the point p lies from the line a–b.
function offLine(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return dist(p, { x: a.x + dx * t, y: a.y + dy * t });
}

// The subs in the order they are laid out: { ring: [...], hung: [{ sub, up }] }, each spot after the one it hangs from, the nearest to it first. A chain that reaches no ward of the ring stays on it.
function sorted(subs) {
  const byId = new Map(subs.map(s => [s.id, s]));
  const depth = s => {
    let n = 0;
    for (let at = s; at.from && at.from !== at.id && byId.has(at.from); at = byId.get(at.from)) if ((n += 1) > subs.length) return 0;
    return n;
  };
  const rows = subs.map((sub, i) => ({ sub, i, deep: depth(sub), up: byId.get(sub.from) }));
  return {
    ring: rows.filter(r => !r.deep).map(r => r.sub),
    hung: rows.filter(r => r.deep).map(r => ({ ...r, far: dist(r.sub, r.up) })).sort((a, b) => a.deep - b.deep || a.far - b.far || a.i - b.i),
  };
}

// One try: the ring at R px with `gap` px between its dots, then each hung spot at its cheapest free place. { at: Map id → { x, y }, cost }.
function lay(hub, ring, hung, gap, R) {
  const at = new Map();
  const centre = { x: 0, y: 0 };
  const lines = [];
  const angles = ringAngles(hub, ring, gap, R);
  ring.forEach((s, i) => {
    const p = { x: R * Math.cos(angles[i]), y: R * Math.sin(angles[i]) };
    at.set(s.id, p);
    lines.push({ a: centre, b: p, of: s.id });
  });
  let cost = 0;
  for (const { sub, up } of hung) {
    const from = at.get(up.id);
    const way = Math.atan2(sub.y - up.y, sub.x - up.x);
    const dots = [centre, ...at.values()];
    // (its ward's own line to the town may run under it: that is its true bearing when the ward lies straight behind)
    const apart = p => dots.every(d => dist(d, p) >= APART_PX - 1e-6);
    const free = p => apart(p) && dots.every(d => d === from || offLine(d, from, p) >= LINE_PX) && lines.every(l => l.of === up.id || offLine(p, l.a, l.b) >= LINE_PX);
    const spot = (r, turn) => ({ x: from.x + r * Math.cos(way + turn), y: from.y + r * Math.sin(way + turn) });
    let best = null;
    TURNS.forEach((turn, t) => {
      for (let i = 0; i <= STEPS; i += 1) {
        const c = (i * i) / 4 + Math.ceil(t / 2) * TURN_COST;   // (near its ward first)
        if (best && c >= best.c) break;
        const p = spot(APART_PX + i * STEP_PX, turn);
        if (free(p)) best = { p, c };
      }
    });
    // (no such place: the nearest one that covers no other dot, whatever lines it crosses)
    for (let i = 0; !best; i += 1) for (const turn of TURNS) best ??= apart(spot(APART_PX + i * STEP_PX, turn)) ? { p: spot(APART_PX + i * STEP_PX, turn), c: NO_ROOM + i } : null;
    at.set(sub.id, best.p);
    lines.push({ a: from, b: best.p, of: sub.id });
    cost += best.c;
  }
  return { at, cost };
}

// The px a try reaches past the map's half width or half height.
const past = (at, w, h) => Math.max(0, ...[...at.values()].map(p => Math.max(Math.abs(p.x) - w, Math.abs(p.y) - h)));
const cache = new WeakMap();

/**
 * The fan of the town `hub` with its sub-places `subs`: { at: Map id → { x, y } px from the town, up: Map id → the id of the ward it hangs from (a ward on
 * the ring has none), reach: px from the town to its farthest dot }. The ring is made only as much wider as its hung spots need. `halfW`, `halfH`: px from
 * the middle of the map to its side and to its top, which it keeps within when it can. The same list on the same map gives the same answer.
 */
export function fanOf(hub, subs, halfW = Infinity, halfH = Infinity) {
  const kept = cache.get(subs);
  if (kept?.halfW === halfW && kept.halfH === halfH) return kept.out;
  const { ring, hung } = sorted(subs);
  const least = ringPx(hub, ring);
  let best = null;
  for (const gap of hung.length ? GAPS : GAPS.slice(0, 1)) {
    for (const room of hung.length ? ROOMS : ROOMS.slice(0, 1)) {
      const R = ringPx(hub, ring, gap) + room;
      const extra = (R - least) * RING_COST;
      if (best && extra >= best.cost) continue;
      const tried = lay(hub, ring, hung, gap, R);
      const cost = tried.cost + extra + past(tried.at, halfW, halfH) * PAST_COST;
      if (!best || cost < best.cost) best = { at: tried.at, cost };
    }
  }
  const out = { at: best.at, up: new Map(hung.map(h => [h.sub.id, h.up.id])), reach: Math.max(...[...best.at.values()].map(p => Math.hypot(p.x, p.y))) };
  cache.set(subs, { halfW, halfH, out });
  return out;
}
