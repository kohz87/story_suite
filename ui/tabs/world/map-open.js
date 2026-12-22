// Works out the view the map opens with and goes back to on reset: on where you are drawn, close enough that a town you are in or by is fanned, moved only as far as its wards and the camps round it need. Pure.
import { layoutGroups } from './map-groups.js';
import { openScale, roomOf } from './map-room.js';
import { openBox, zoomLimits } from './map-view.js';

const PAD_PX = 28;   // px kept between a dot and the map's edge
const DOT_PX = 10;   // px kept between a dot and the label over the map's foot
const ASIDE_PX = 32; // and at most this far aside for it: on the tab's low map you stay near the middle

// The centre (px) on one axis: `at` (you) moved the least that brings each list of `wanted` (the last counts most) inside `half` px. A list too long for the map is
// centred; but when not even the last, you and the camps, fits, you stay in the middle.
function centred(at, wanted, half) {
  const room = half - PAD_PX;
  const span = list => [Math.max(...list) - room, Math.min(...list) + room];
  const [low, high] = span(wanted.at(-1));
  if (low > high) return at;
  return wanted.reduce((c, list) => {
    const [lo, hi] = span(list);
    return lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, c));
  }, at);
}

// Where to move the middle `c` (px from the town) so that no dot of `dots` lies under the label's box `foot`, losing none that `must` stay in view; as little as does it.
function clearOf(foot, c, dots, must, W, H) {
  if (!foot) return c;
  const on = (p, m) => ({ x: p.x - m.x + W / 2, y: p.y - m.y + H / 2 });
  const lost = (list, m) => list.filter(p => { const { x, y } = on(p, m); return x < PAD_PX - 1e-6 || y < PAD_PX - 1e-6 || x > W - PAD_PX + 1e-6 || y > H - PAD_PX + 1e-6; }).length;
  const under = m => dots.filter(p => { const { x, y } = on(p, m); return x > foot.x - DOT_PX && x < foot.x + foot.w + DOT_PX && y > foot.y - DOT_PX && y < foot.y + foot.h + DOT_PX; }).length;
  let best = { m: c, cost: under(c) * 1000 };
  const kept = lost(must, c), all = lost(dots, c);
  for (let up = 0; up <= foot.h + 4 * DOT_PX; up += 4) for (let right = 0; right <= ASIDE_PX; right += 8) {
    const m = { x: c.x - right, y: c.y + up };
    if (lost(must, m) > kept) continue;
    const cost = under(m) * 1000 + Math.max(0, lost(dots, m) - all) * 300 + up + right;
    if (cost < best.cost) best = { m, cost };
  }
  return best.m;
}

/** The opening view of `places` (folded as `groups`) on a map W × H px; `tripIds`: the trip's places; `foot`: the px box of the label over the map's foot, which the dots keep clear of. */
export function openingView(places, groups, { W, H, tripIds = [], foot = null }) {
  const limits = zoomLimits(places);
  const ratio = H / W;
  const wide = openBox(places, { ratio, px: W, limits, tripIds });
  const here = places.find(p => p.here);
  if (!here) return wide;
  const top = places.find(p => p.id === groups.parent.get(here.id)) ?? here;
  const room = roomOf(places, groups, W, H);
  const town = room.home.get(top.id) ?? top;
  const layAt = w => layoutGroups(places, groups, { x: 0, y: 0, w, h: w * ratio }, W / w, limits.min);
  // (where you are is not always where you are drawn: a camp by a town is drawn clear of it)
  const plain = () => { const p = layAt(wide.w).pos.get(here.id); return { ...wide, x: p.x - wide.w / 2, y: p.y - wide.h / 2 }; };
  const from = room.fansAt.get(town.id);
  if (from === undefined) return plain();
  const w = Math.min(wide.w, limits.min * 4, W / openScale(from)), scale = W / w;
  const lay = layAt(w);
  const px = p => { const q = lay.pos.get(p.id); return { x: (q.x - town.x) * scale, y: (q.y - town.y) * scale }; };
  const you = px(here);
  // (a camp that far from its nearest town is not by it)
  if (Math.hypot(you.x, you.y) > Math.max(Math.min(W, H) / 2 - PAD_PX, roundPx(lay, town, scale))) return plain();
  // The camps that had to be moved clear of it; one that lies farther out is left to the open map.
  const camps = (room.homes.get(town.id) ?? []).filter(c => { const q = lay.pos.get(c.id); return q.x !== c.x || q.y !== c.y; }).map(px);
  const all = [you, { x: 0, y: 0 }, ...(lay.fans.find(f => f.hub.id === town.id)?.subs ?? []).map(px), ...camps];
  const wanted = axis => [all, [you, { x: 0, y: 0 }, ...camps], [you, ...camps]].map(list => list.map(p => p[axis]));
  const middle = clearOf(foot, { x: centred(you.x, wanted('x'), W / 2), y: centred(you.y, wanted('y'), H / 2) }, all, [you, ...camps], W, H);
  const x = town.x + middle.x / scale, y = town.y + middle.y / scale;
  return { x: x - w / 2, y: y - (w * ratio) / 2, w, h: w * ratio };
}

// The px from a town to the farthest place drawn round it (its fan and the places out of town moved clear of it).
function roundPx(lay, town, scale) {
  const round = lay.shown.filter(p => p.moved === town.id || lay.fans.some(f => f.hub.id === town.id && f.subs.includes(p)));
  return Math.max(0, ...round.map(p => Math.hypot(p.x - town.x, p.y - town.y) * scale)) + 1;
}
