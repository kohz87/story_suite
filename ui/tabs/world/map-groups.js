// Folds a town's sub-places (its wards, the dungeon under it) into one map marker, fans them out round the town at a close zoom (an open ring, the town's name in the gap), and pans the map so a place stays clear of the sheet.
import { placeOutside } from './map-outside.js';
import { roomOf } from './map-room.js';
import { zoomLimits } from './map-view.js';

const HUB_KINDS = [/capital/i, /city/i, /town|port|harbou?r|village|hamlet|market/i, /fort|outpost|camp|keep|hold|tower|watch|depot/i];
const FOLD_PX = 15;       // a place out of town drawn nearer than this to a folded town goes into its marker: zoomed out the two are one spot
const SHEET_GAP_PX = 28;  // px kept between a place and the sheet's edge
const key = text => String(text ?? '').trim().toLowerCase();
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const hubRank = p => {
  const i = HUB_KINDS.findIndex(re => re.test(p.kind ?? ''));
  return i < 0 ? HUB_KINDS.length : i;
};
const cache = new WeakMap();

/** A sub-place's name under its town: "Auvoth / Sealcrown" under Auvoth is "Sealcrown"; other names stay whole. */
export function subName(place, hub) {
  const head = `${hub?.name ?? ''} / `;
  return hub && key(place.name).startsWith(key(head)) ? place.name.slice(head.length) : place.name;
}

/**
 * Which places fold into a town: a "Town / Ward" name under that town (when it lies within a tenth of the closest zoom's width),
 * and any place nearly on top of a place of the same or a higher kind (within a sixtieth of that width), cities first.
 * A place out of town (`outside`) folds into none and takes in only its own rooms ("Willow Camp / Tent", "Willow Camp Tent").
 * Returns { parent: Map sub id → town id, subs: Map town id → its sub-places in list order }; the same list gives the same answer.
 */
export function groupPlaces(places = []) {
  if (cache.has(places)) return cache.get(places);
  const min = zoomLimits(places).min;
  const byName = new Map(places.map(p => [key(p.name), p]));
  const parent = new Map();
  for (const p of places) {
    const cut = p.name.indexOf(' / ');
    const top = cut > 0 ? byName.get(key(p.name.slice(0, cut))) : null;
    if (top && top !== p && !p.outside && !top.name.includes(' / ') && dist(p, top) <= min / 10) parent.set(p.id, top.id);
  }
  for (const hub of places.filter(p => p.outside)) {
    for (const q of places) if (!q.outside && !parent.has(q.id) && key(q.name).startsWith(`${key(hub.name)} `) && dist(q, hub) <= min / 10) parent.set(q.id, hub.id);
  }
  const order = places.map((p, i) => ({ p, i })).sort((a, b) => hubRank(a.p) - hubRank(b.p) || a.i - b.i).map(o => o.p);
  for (const hub of order) {
    if (hub.outside || parent.has(hub.id)) continue;
    for (const q of places) {
      if (q === hub || q.outside || parent.has(q.id) || dist(q, hub) > min / 60) continue;
      for (const [s, h] of parent) if (h === q.id) parent.set(s, hub.id);
      parent.set(q.id, hub.id);
    }
  }
  const subs = new Map();
  for (const p of places) {
    const h = parent.get(p.id);
    if (h) subs.set(h, [...(subs.get(h) ?? []), p]);
  }
  const out = { parent, subs };
  cache.set(places, out);
  return out;
}

/**
 * The places to draw at this view (scale px per map unit; minW zoomLimits' min, the fold measure). A folded town is one marker named "Auvoth · 4" that is here, visited,
 * when any of its sub-places is, with `has` = their ids. A town fans once its fan and the places out of town drawn round it are clear of, and nearer than, every other place
 * (map-room.js), never when zoomed far out: it keeps its own name, its sub-places sit on a ring round it under their short names, a spot told from a ward by that ward
 * (map-hang.js). A place out of town too near its town is drawn clear of it (map-outside.js, marked `moved`: the town's id), and goes into the marker of a town that is not
 * fanned when the two are one spot at this zoom. Returns { shown, pos: Map id → drawn place (a folded sub-place → its town), alias: Map folded sub id → town id,
 * fans: [{ hub, subs, up: Map sub id → the id of the ward it hangs from }], off: Set of the ids drawn elsewhere than at their true point, toScale: some
 * town is spread out at its true size }. Zoomed in further a fanned town grows until all of it lies at its true points (map-grow.js); a guessed one there is marked `guess`, and `by` has
 * the ids of the camps round it.
 */
export function layoutGroups(places, groups, vb, scale, minW) {
  const shown = [];
  const pos = new Map();
  const alias = new Map();
  const fans = [];
  const room = roomOf(places, groups, vb.w * scale, vb.h * scale);
  const off = new Set();
  const by = new Set();
  let toScale = false;
  // (a place out of town fans its own rooms with its town; with no town on the map, once zoomed in close)
  const fanned = p => groups.subs.has(p.id) && room.opens(p, scale);
  // Where one of `hub`'s places is drawn: at its true point once the town has grown that far.
  const point = (hub, p, at) => {
    if (at.off) off.add(p.id);
    return { ...(at.off ? { x: hub.x + at.x / scale, y: hub.y + at.y / scale } : { x: p.x, y: p.y }), ...(at.guess ? { guess: true } : {}) };
  };
  const draw = (p, subs) => {
    if (!subs) {
      shown.push(p);
      pos.set(p.id, p);
    } else if (fanned(p)) {
      const { up } = room.fan(p);
      const grown = room.grow(p), at = grown.at(scale);
      toScale ||= scale >= grown.trueAt;
      const ring = subs.map(s => ({ ...s, ...point(p, s, at.get(s.id)), name: subName(s, p) }));
      shown.push(p, ...ring);
      pos.set(p.id, p);
      for (const s of ring) pos.set(s.id, s);
      fans.push({ hub: p, subs: ring, up });
    } else {
      const folded = { ...p, name: `${p.name} · ${subs.length}`, here: p.here || subs.some(s => s.here), visited: p.visited || subs.some(s => s.visited), has: subs.map(s => s.id) };
      shown.push(folded);
      for (const id of [p.id, ...folded.has]) pos.set(id, folded);
      for (const s of subs) alias.set(s.id, p.id);
    }
  };
  // The places out of town each town's marker takes in at this view, each with its own rooms; the others are drawn round it.
  const near = (town, p) => !room.opens(town, scale) && dist(town, p) * scale < FOLD_PX;
  const round = [];
  for (const p of places) {
    if (groups.parent.has(p.id) || p.outside) continue;
    const camps = room.homes.get(p.id) ?? [];
    const taken = camps.filter(c => near(p, c)).flatMap(c => [c, ...(groups.subs.get(c.id) ?? [])]);
    const subs = [...(groups.subs.get(p.id) ?? []), ...taken];
    draw(p, subs.length ? subs : undefined);
    const left = camps.filter(c => !near(p, c));
    if (left.length) round.push({ town: p, camps: left });
  }
  const alone = places.filter(p => p.outside && !groups.parent.has(p.id) && !room.home.has(p.id));
  if (alone.length) round.push({ town: null, camps: alone });
  const marks = shown.map(({ x, y }) => ({ x, y }));
  const put = (place, at, town) => {
    // Its own rooms go with it: its point and theirs are moved together.
    const rooms = groups.subs.get(place.id)?.map(s => ({ ...s, x: s.x + at.x - place.x, y: s.y + at.y - place.y }));
    marks.push({ x: at.x, y: at.y });
    draw(at.moved || at.guess ? { ...place, x: at.x, y: at.y, ...(at.moved ? { moved: town?.id } : {}), ...(at.guess ? { guess: true } : {}) } : place, rooms);
  };
  for (const { town, camps } of round) {
    if (town && room.opens(town, scale)) {
      const grown = room.grow(town), at = grown.at(scale);
      if (scale >= grown.trueAt) for (const c of camps) by.add(c.id);
      for (const c of camps) put(c, { ...point(town, c, at.get(c.id)), moved: at.get(c.id).off }, town);
      continue;
    }
    const options = town ? { cap: far => room.cap(town, far) } : { cap: () => 0 };
    for (const { place, x, y, moved } of placeOutside(town ?? camps[0], camps, { ...options, scale, marks, size: p => (fanned(p) ? room.fan(p).reach : 0), never: minW / 60 })) {
      if (moved) off.add(place.id);
      put(place, { x, y, moved }, town);
    }
  }
  return { shown, pos, alias, fans, off, toScale, by };
}

/**
 * The view box that keeps point `pt` clear of a sheet over the map, or null when it is clear already or there is no room above the
 * sheet. One off the map's side goes to the middle. cover = the sheet's px box measured from the map's top-left { top, bottom, left, right }; H = the map's px height.
 */
export function panAbove(vb, pt, scale, cover, H) {
  const sx = (pt.x - vb.x) * scale;
  const sy = (pt.y - vb.y) * scale;
  const g = SHEET_GAP_PX;
  const hidden = sy < g || sy > H - g || (sx > cover.left - g && sx < cover.right + g && sy > cover.top - g && sy < cover.bottom + g);
  const free = Math.min(cover.top, H), room = free >= 3 * g;
  const aside = sx < 0 || sx > vb.w * scale;
  if (!aside && (!hidden || !room)) return null;
  return { ...vb, x: aside ? pt.x - vb.w / 2 : vb.x, y: hidden ? vb.y + (sy - (room ? free : H) / 2) / scale : vb.y };
}
