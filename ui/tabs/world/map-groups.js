// Folds a town's sub-places (its wards, the dungeon under it) into one map marker, fans them out round the town at a close zoom (an open ring, the town's name in the gap), and pans the map so a place stays clear of the sheet.
import { fanOf } from './map-hang.js';
import { placeOutside } from './map-outside.js';
import { zoomLimits } from './map-view.js';

const HUB_KINDS = [/capital/i, /city/i, /town|port|harbou?r|village|hamlet|market/i, /fort|outpost|camp|keep|hold|tower|watch|depot/i];
const EDGE_PX = 12;       // px kept between a fan and the map's edge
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

// A town's sub-places fan out once its fan clears every other place, at once at the closest zoom, never when zoomed far out.
function fansOut(hub, reach, places, parent, vb, scale, minW) {
  if (vb.w > minW * 4) return false;
  if (vb.w <= minW * 1.05) return true;
  const room = (2 * reach() + 30) / scale;
  // (a place out of town, and its own rooms, are drawn clear of the ring: map-outside.js)
  const out = new Set(places.filter(q => q.outside).map(q => q.id));
  return places.every(q => q === hub || out.has(q.id) || out.has(parent.get(q.id)) || parent.get(q.id) === hub.id || dist(q, hub) >= room);
}

/**
 * The places to draw at this view (scale px per map unit; minW the closest zoom's width). A folded town is one marker named
 * "Auvoth · 4" that is here, visited, when any of its sub-places is, with `has` = their ids; a fanned town keeps its own name and its
 * sub-places sit on a ring round it under their short names, a spot told from a ward by that ward (map-hang.js); a place out of town too near one is drawn clear of it
 * (map-outside.js), and goes into the marker of a town that is not fanned when the two are one spot at this zoom. Returns { shown, pos: Map id → drawn place (a folded sub-place → its town), alias: Map folded sub id → town id, fans: [{ hub, subs, up: Map sub id → the id of the ward it hangs from }] }.
 */
export function layoutGroups(places, groups, vb, scale, minW) {
  const shown = [];
  const pos = new Map();
  const alias = new Map();
  const fans = [];
  const fan = p => fanOf(p, groups.subs.get(p.id), Math.round(vb.w * scale / 2) - EDGE_PX, Math.round(vb.h * scale / 2) - EDGE_PX);
  const top = places.filter(p => !groups.parent.has(p.id));
  const fanned = new Set(top.filter(p => groups.subs.has(p.id) && fansOut(p, () => fan(p).reach, places, groups.parent, vb, scale, minW)).map(p => p.id));
  // Folded town id → the places out of town (each with its own rooms) that its marker takes in at this view.
  const taken = new Map();
  for (const p of top) {
    if (!p.outside) continue;
    let hub = null;
    for (const q of top) if (!q.outside && (!hub || dist(q, p) < dist(hub, p))) hub = q;
    if (hub && !fanned.has(hub.id) && dist(hub, p) * scale < FOLD_PX) taken.set(hub.id, [...(taken.get(hub.id) ?? []), p, ...(groups.subs.get(p.id) ?? [])]);
  }
  const inside = new Set([...taken.values()].flat().map(p => p.id));
  const draw = (p, subs) => {
    if (!subs) {
      shown.push(p);
      pos.set(p.id, p);
    } else if (fanned.has(p.id)) {
      const { at, up } = fan(p);
      const ring = subs.map(s => ({ ...s, x: p.x + at.get(s.id).x / scale, y: p.y + at.get(s.id).y / scale, name: subName(s, p) }));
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
  for (const p of top) if (!p.outside) draw(p, taken.has(p.id) ? [...(groups.subs.get(p.id) ?? []), ...taken.get(p.id)] : groups.subs.get(p.id));
  const outside = top.filter(p => p.outside && !inside.has(p.id));
  if (outside.length) {
    const ringOf = p => (fanned.has(p.id) ? fan(p).reach : 0);
    const hubs = new Map(top.filter(p => !p.outside).map(p => [p.id, ringOf(p)]));
    const marks = shown.map(p => ({ x: p.x, y: p.y, hub: hubs.has(p.id), ring: hubs.get(p.id) ?? 0 }));
    // Its own rooms go with it: its point and theirs are moved together.
    for (const { place, x, y } of placeOutside(outside, marks, scale, minW / 60, ringOf)) {
      const rooms = groups.subs.get(place.id)?.map(s => ({ ...s, x: s.x + x - place.x, y: s.y + y - place.y }));
      draw(x === place.x && y === place.y ? place : { ...place, x, y }, rooms);
    }
  }
  return { shown, pos, alias, fans };
}

/**
 * The view box that keeps point `pt` clear of a sheet over the map, or null when it is clear already or there is no room above the
 * sheet. cover = the sheet's px box measured from the map's top-left { top, bottom, left, right }; H = the map's px height.
 */
export function panAbove(vb, pt, scale, cover, H) {
  const sx = (pt.x - vb.x) * scale;
  const sy = (pt.y - vb.y) * scale;
  const g = SHEET_GAP_PX;
  const hidden = sy < g || sy > H - g || (sx > cover.left - g && sx < cover.right + g && sy > cover.top - g && sy < cover.bottom + g);
  const free = Math.min(cover.top, H);
  if (!hidden || free < 3 * g) return null;
  return { ...vb, y: vb.y + (sy - free / 2) / scale };
}
