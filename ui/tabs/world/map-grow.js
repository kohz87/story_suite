// Grows a fanned town to its true size as the map zooms in: every ward, spot and camp goes from its place in the fan to its true point, outward, without a jump, by a time picked so that no two dots cover each other on the way. Pure.

const NEAR = 1.5;        // a camp within this many times the farthest ward's distance grows with the town; one farther off is kept clear of it
const HIDE_PX = 26;      // two dots nearer than this cover each other
const EASY_PX = 48;      // and from here on each has its own tap circle
const CLEAR_PX = 30;     // px a camp off the town keeps from another
const RATIO = 1.07;      // the step between the scales the search looks at
const LATER = [1, 1.15, 1.35, 1.6, 2, 2.6, 3.4, 4.5, 6];   // how much later than it could a dot may come to its true point
const WAIT = [0, 0.25, 0.5, 0.7, 0.85];   // how long it stays in its place before it sets off (part of the way, by zoom)
const TURN = 0.6;        // a dot that turns a radian round the town takes at least this much more zoom to do it
const BESIDE_PX = 48;    // where one stands that truly shares its point with another: this far from it, round it
const LATE_COST = 25;
const BACK_COST = 0.5;   // a px a dot goes back towards the town
const ROOM_TO_TURN = 1.5;  // a guess needs this much zoom past where it could first be true, to come there clear of the others
const LEAST_ROOM = 2;    // the growth takes at least this much zoom
const TINY = 1e-6;       // map units: nearer than this is the same point
const size = p => Math.hypot(p.x, p.y);
const less = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const plus = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const turnOf = (a, b) => { const t = Math.atan2(b.y, b.x) - Math.atan2(a.y, a.x); return t - 2 * Math.PI * Math.round(t / (2 * Math.PI)); };
const times = (p, k) => ({ x: p.x * k, y: p.y * k });

/**
 * The members of a fan, each after the one it hangs from: `list` = [{ id, up: id or undefined, fan: px from the town when it fans, truly: map units from the town, guessed, camp }].
 * Each gains `least`: the town scale (px per unit) from which it can stand at its true point without coming nearer to the town or to what it hangs from. Infinity: its true point is the town's own.
 * One that hangs from none and shares its true point with one before it gets `beside`: where it ends, px from that one.
 */
export function membersOf(given) {
  const done = new Map();
  const list = twins(given);
  let left = list;
  while (left.length) {
    const ready = left.filter(m => !m.up || done.has(m.up) || !left.some(o => o.id === m.up));
    for (const m of ready.length ? ready : left) {
      const up = done.get(m.up) ?? null;
      const off = less(m.fan, up?.fan ?? { x: 0, y: 0 }), gap = size(less(m.truly, up?.truly ?? { x: 0, y: 0 })), far = size(m.truly);
      const least = m.beside ? up.least : far < TINY || gap < TINY ? Infinity : Math.max(up && up.least < Infinity ? up.least : 0, size(off) / gap, size(m.fan) / far);
      done.set(m.id, { ...m, up, off, far, least });
    }
    left = left.filter(m => !done.has(m.id));
  }
  return [...done.values()];
}

// The list with each place that shares the point of an earlier one (worlds under one gate) hung beside that one, spread round it.
function twins(list) {
  const own = new Set();
  const rows = list.map((m, i) => {
    const first = m.up || size(m.truly) < TINY ? null : list.slice(0, i).find(o => !o.up && !own.has(o.id) && size(less(o.truly, m.truly)) < TINY);
    if (first) own.add(m.id);
    return first ? { ...m, up: first.id, twin: true } : m;
  });
  return rows.map(m => {
    if (!m.twin) return m;
    // (in the order they stand round it in the fan, the first where it is: none has far to turn)
    const first = rows.find(o => o.id === m.up).fan, way = o => { const d = less(o.fan, first); return Math.atan2(d.y, d.x); };
    const ways = rows.filter(o => o.twin && o.up === m.up).sort((a, b) => way(a) - way(b)), n = ways.length;
    const a = way(ways[0]) + (2 * Math.PI * ways.indexOf(m)) / n, r = Math.max(BESIDE_PX, (BESIDE_PX * n) / (2 * Math.PI));
    return { ...m, beside: { x: r * Math.cos(a), y: r * Math.sin(a) } };
  });
}

// Where member m is (px from the town) when the town is drawn at `k` px per unit.
function spot(m, k) {
  if (k >= m.end) return m.beside ? plus(spot(m.up, k), m.beside) : times(m.truly, k);
  const from = m.up ? spot(m.up, k) : { x: 0, y: 0 };
  if (k <= m.start) return plus(from, m.off);
  const e = (k - m.start) / (m.end - m.start);
  const r = m.r0 + (m.r1 - m.r0) * e, a = m.a0 + m.turn * e;
  return { x: from.x + r * Math.cos(a), y: from.y + r * Math.sin(a) };
}

// The same member setting off at `start` and true from `end`: round what it hangs from, the shorter way.
function timed(m, start, end) {
  if (end === Infinity) return { ...m, start: Infinity, end };
  const to = m.beside ?? less(times(m.truly, end), m.up ? spot(m.up, end) : { x: 0, y: 0 });
  return { ...m, start, end, a0: Math.atan2(m.off.y, m.off.x), turn: turnOf(m.off, to), r0: size(m.off), r1: size(to) };
}

// Each member with its times, the cheapest of a few for each in turn.
function planned(members, first, last) {
  const steps = [];
  for (let k = first; k < last * RATIO; k *= RATIO) steps.push(Math.min(k, last));
  const out = new Map();
  const tracks = new Map([['', steps.map(() => ({ x: 0, y: 0 }))]]);
  const cost = (id, track, best) => {
    let c = 0;
    let far = 0;
    for (let i = 0; i < steps.length && c < best; i += 1) {
      const p = track(steps[i]), r = size(p);
      if (r < far) c += (far - r) * BACK_COST;
      far = r;
      for (const [who, other] of tracks) {
        if (who === id) continue;
        const g = Math.hypot(other[i].x - p.x, other[i].y - p.y);
        if (g < HIDE_PX) c += (HIDE_PX - g) * 3;
        if (g < EASY_PX) c += (EASY_PX - g) / 16;
      }
    }
    return c;
  };
  const pick = raw => {
    const m = { ...raw, up: raw.up ? out.get(raw.up.id) : null };
    const begin = Math.min(Math.max(first, m.up && m.up.end < Infinity ? m.up.end : first), last);
    const width = m.least === Infinity ? 1 : 1 + TURN * Math.abs(turnOf(m.off, m.beside ?? less(m.truly, m.up?.truly ?? { x: 0, y: 0 })));
    const soon = Math.min(Math.max(m.least, begin * width), last), from = Math.max(first, Math.min(begin, soon / width));   // (none sets off before the fan opens)
    let best = null;
    const ends = m.least === Infinity ? [Infinity] : [...new Set(LATER.map(by => Math.min(soon * by, last)))];
    for (const end of ends) for (const wait of end === Infinity ? [0] : WAIT) {
      if (wait && (end / from) ** (1 - wait) < width) continue;
      const late = end === Infinity ? 0 : Math.log(end / soon) * LATE_COST;
      if (best && late >= best.c) continue;
      const tried = timed(m, from * (end / from) ** wait, end);
      const c = late + cost(m.id, k => spot(tried, k), (best?.c ?? Infinity) - late);
      if (!best || c < best.c) best = { c, tried };
    }
    out.set(m.id, best.tried);
    tracks.set(m.id, steps.map(k => spot(best.tried, k)));
  };
  for (const m of members) pick(m);
  // Guessed ones turn far and may meet: each that nothing hangs from is timed once more, now that all the others are.
  for (const m of members) if (m.guessed && !members.some(o => o.up?.id === m.id)) pick(m);
  return [...out.values()];
}

/**
 * How the fan of a town opened at `from` px per unit grows; `to`: the scale by which all of it must be true. Returns { trueAt: the scale from which the town is true to scale
 * (Infinity: never), at(scale) → Map id → { x, y: px from the town, off: not at its true point, guess: only a guess (or on the very point of the town or of another), in a town drawn true to
 * scale } }. The town grows more slowly than the map zooms until the two meet, so nothing of it passes another town that lies farther.
 * One whose true point is the town's own stays where the fan has it.
 */
export function growthOf(given, { from, to }) {
  // (a guess that could stand at its point only closer in than the map goes keeps its place in the fan: on its way it would lie on the others)
  const members = given.map(m => (m.guessed && m.least * ROOM_TO_TURN > to ? { ...m, least: Infinity } : m));
  const wards = members.filter(m => !m.camp);
  const edge = Math.max(0, ...wards.map(m => m.far)) * NEAR;
  const inside = members.filter(m => !m.camp || m.far <= edge), beyond = members.filter(m => m.camp && m.far > edge).sort((a, b) => a.far - b.far);
  const can = inside.filter(m => m.least < Infinity);
  const first = Math.min(...can.map(m => size(m.fan) / m.far), to);
  const grows = can.length > 0 && to >= from * LEAST_ROOM;
  const list = grows ? planned(inside, first, to) : inside.map(m => ({ ...timed(m, Infinity, Infinity) }));
  const ends = grows ? Math.max(from * LEAST_ROOM, ...list.filter(m => m.end < Infinity).map(m => m.end)) : Infinity;
  const power = Math.log(ends / first) / Math.log(ends / from);
  // The town's own px per unit at the map's: larger than life until the two meet.
  const own = scale => (scale >= ends ? scale : first * (Math.max(scale, from) / from) ** power);
  const outer = Math.max(0, ...inside.map(m => size(m.fan)));
  return {
    trueAt: ends,
    at(scale) {
      const k = grows ? own(scale) : 0;
      const spots = new Map();
      for (const m of list) spots.set(m.id, { ...spot(m, k), off: Boolean(m.beside) || !(scale >= ends && k >= m.end), guess: scale >= ends && (m.guessed || Boolean(m.beside) || m.end === Infinity) });
      const grown = Math.max(0, ...[...spots.values()].map(size)) - outer;   // (those beyond go out as the town does)
      const before = [];
      for (const m of beyond) {
        const way = m.far > TINY ? times(m.truly, 1 / m.far) : { x: 0, y: -1 };
        let r = Math.max(m.far * scale, size(m.fan) + grown);
        for (const b of before) {
          const along = b.x * way.x + b.y * way.y, aside = Math.abs(b.x * way.y - b.y * way.x);
          if (aside < CLEAR_PX && r > along - TINY) r = Math.max(r, along + Math.sqrt(CLEAR_PX ** 2 - aside ** 2));
        }
        const p = { ...times(way, r), off: r > m.far * scale + 1e-6, guess: scale >= ends && m.guessed };
        before.push(p);
        spots.set(m.id, p);
      }
      return spots;
    },
  };
}
