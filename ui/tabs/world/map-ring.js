// Where a fanned town's sub-places sit on the ring round it: a known one at its true bearing from the town, the guessed ones in the room between, none too close. Pure.

const RING_GAP_PX = 50;   // px between neighbouring fanned dots, room for two 24 px tap circles
const RING_MIN_PX = 56;   // px from the town to its fanned sub-places at the least
const TURN = 2 * Math.PI;
const OPEN = Math.PI / 3;  // the ring leaves this arc free on the town's right, for the town's own name
const NAME_WEIGHT = 4;    // how much harder the name's arc is to push aside than a dot

// The angle (screen radians, 0 = right, clockwise) of sub-place i of n when none is known: round the ring from below-right to above-right; a lone one sits above.
const slotAngle = (i, n) => (n < 2 ? -Math.PI / 2 : OPEN / 2 + ((TURN - OPEN) * i) / (n - 1));
const slotsPx = (n, gap) => (n < 2 ? RING_MIN_PX : Math.max(RING_MIN_PX, gap / (2 * Math.sin((TURN - OPEN) / (n - 1) / 2))));
const turned = a => ((a % TURN) + TURN) % TURN;

// A sub-place's bearing from its town on the screen, or null: its point is only a guess, or the town's own.
function bearingOf(hub, sub) {
  const dx = sub.x - hub.x, dy = sub.y - hub.y;
  return sub.guessed || Math.hypot(dx, dy) < 1e-6 ? null : turned(Math.atan2(dy, dx));
}

/** The px from a town to its fanned sub-places; with known ones among them two slots more than are used, so a dot can keep its bearing. `gap`: px between two neighbours. */
export const ringPx = (hub, subs, gap = RING_GAP_PX) => slotsPx(subs.length > 1 && subs.some(s => bearingOf(hub, s) !== null) ? subs.length + 2 : subs.length, gap);

// The nearest places to `want` (each with its weight) that keep the order and are at least 0 apart, within `span` of one another: neighbours that would cross share their middle.
function inOrder(want, weight, span) {
  const blocks = [];
  want.forEach((at, i) => {
    blocks.push({ at, w: weight[i], n: 1 });
    while (blocks.length > 1 && blocks.at(-2).at > blocks.at(-1).at) {
      const b = blocks.pop(), a = blocks.pop();
      blocks.push({ at: (a.at * a.w + b.at * b.w) / (a.w + b.w), w: a.w + b.w, n: a.n + b.n });
    }
  });
  const out = blocks.flatMap(b => Array(b.n).fill(b.at));
  const over = Math.max(0, out.at(-1) - out[0] - span) / 2;
  return out.map(at => Math.min(Math.max(at, out[0] + over), out.at(-1) - over));
}

/**
 * The angle of each sub-place on its town's ring, in list order. With none known: the even slots. Else each known one at its true bearing, moved
 * along the ring only as far as the gap needs and never past another known one; the others fill the widest gaps. The name's arc stays free unless a true bearing lies in it.
 * `gapPx`, `R`: the px between two neighbours and from the town to the ring, when the ring is made wider than it needs (map-hang.js).
 */
export function ringAngles(hub, subs, gapPx = RING_GAP_PX, R = ringPx(hub, subs, gapPx)) {
  const n = subs.length;
  const bearings = subs.map(s => bearingOf(hub, s));
  if (bearings.every(b => b === null)) return subs.map((_, i) => slotAngle(i, n));
  const gap = 2 * Math.asin(gapPx / (2 * R)) + 1e-9;
  let set = bearings.map((at, i) => ({ at, i })).filter(e => e.at !== null).sort((a, b) => a.at - b.at || a.i - b.i);
  if (n > 1 && !set.some(e => e.at < OPEN / 2 || e.at > TURN - OPEN / 2)) set.unshift({ at: 0, i: -1 });
  const k = set.length;
  const width = e => Math.max(0, TURN * (e === k - 1 ? 1 : 0) + set[(e + 1) % k].at - set[e].at);
  // What the gap after entry e takes with u guessed dots in it: a dot's gap each, the half arc beside the name.
  const side = e => (set[e].i < 0 ? OPEN / 2 : gap);
  const need = (e, u) => (u ? side(e) + side((e + 1) % k) + (u - 1) * gap : Math.max(side(e), side((e + 1) % k)));
  const fill = Array(k).fill(0);
  for (let left = n - set.filter(e => e.i >= 0).length; left > 0; left -= 1) {
    let best = 0;
    for (let e = 1; e < k; e += 1) if (width(e) - need(e, fill[e] + 1) > width(best) - need(best, fill[best] + 1) + 1e-9) best = e;
    fill[best] += 1;
  }
  // Unrolled from the end of the gap with the most room to spare, so nothing is pushed across the cut.
  let cut = 0;
  for (let e = 1; e < k; e += 1) if (width(e) - need(e, fill[e]) > width(cut) - need(cut, fill[cut])) cut = e;
  const order = set.map((_, j) => (cut + 1 + j) % k);
  const from = [0];
  for (let j = 1; j < k; j += 1) from.push(from[j - 1] + need(order[j - 1], fill[order[j - 1]]));
  const first = set[order[0]].at;
  const want = order.map((e, j) => first + turned(set[e].at - first) - from[j]);
  // (several at the very bearing the cut starts from stay at the start, not a full turn on)
  const spare = Math.max(0, TURN - from[k - 1] - need(cut, fill[cut]));
  const at = inOrder(want, order.map(e => (set[e].i < 0 ? NAME_WEIGHT : 1)), spare).map((p, j) => p + from[j]);
  const out = Array(n);
  const free = [];
  order.forEach((e, j) => {
    if (set[e].i >= 0) out[set[e].i] = at[j];
    const next = j === k - 1 ? at[0] + TURN : at[j + 1];
    const lo = at[j] + side(e), hi = next - side((e + 1) % k);
    const step = (hi - lo + 2 * gap) / (fill[e] + 1);
    for (let u = 1; u <= fill[e]; u += 1) free.push(turned(lo - gap + step * u));
  });
  free.sort((a, b) => a - b);
  bearings.forEach((b, i) => { if (b === null) out[i] = free.shift(); });
  return out;
}
