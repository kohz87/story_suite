// Builds the map: a SVG with wheel, pinch, drag and double-tap zoom and pan, of plain place dots, roads and the route line, with zoom, reset and line controls on the element; labels that would overlap wait for a closer zoom.
import { h, svgEl } from '../../kit/dom.js';
import { labelGeom, planLabels, planRegions } from './map-labels.js';
import { fitView, zoomLimits } from './map-view.js';
import { openingView } from './map-open.js';
import { openScale, roomOf } from './map-room.js';
import { followZoom, pressZoom } from './map-hold.js';
import { footBox, scaleBar } from './map-corners.js';
import { placePulse, pulseRing } from './pulse.js';
import { attachMapGestures } from './map-gestures.js';
import { groupPlaces, layoutGroups, panAbove } from './map-groups.js';

export { fitBox } from './map-view.js';
const KIND_GLYPHS = [[/port|harbou?r/i, 'port'], [/ford|bridge|mill/i, 'ford'], [/city/i, 'city'], [/village|hamlet/i, 'village'],
  [/outpost|fort|camp/i, 'outpost'], [/tower|watch/i, 'tower'], [/ruin/i, 'ruin']];
const viewText = vb => `${vb.x} ${vb.y} ${vb.w} ${vb.h}`;
const UNMEASURED_PX = 700;   // the map's width until it is measured
const REDRAW = 1.08;         // a wheel or pinch redraws the places each time it has zoomed this far, so they move smoothly
const isBig = p => Boolean(p.here) || /capital|city|market/i.test(p.kind ?? '');

/** Picks the glyph name for a place kind such as "Port town" or "Ruin"; towns are the fallback. */
export function placeGlyph(kind) {
  const hit = KIND_GLYPHS.find(([re]) => re.test(String(kind ?? '')));
  return hit ? hit[1] : 'town';
}

/** Marks one place as selected (or none) on an already drawn map; a folded sub-place marks its town. */
export function markSelected(root, id) {
  for (const g of root.querySelectorAll('[data-pl]')) {
    g.classList.toggle('sel', Boolean(id) && (g.dataset.pl === id || String(g.dataset.has ?? '').split(' ').includes(id)));
  }
}

// A place's name beside its dot, or centred over or under it (lab = { side, dy px } from planLabels).
function nameText(p, u, lab, act) {
  const { r, fs } = labelGeom(p, u);
  const flip = lab?.side === 'l';
  return svgEl('text', { x: lab?.side === 'm' ? p.x : flip ? p.x - r - 6 * u : p.x + r + 6 * u, y: p.y + fs * 0.35 + (lab?.dy ?? 0) * u, 'text-anchor': lab?.side === 'm' ? 'middle' : flip ? 'end' : 'start', style: { 'font-size': `${fs}px`, 'stroke-width': `${3 * u}px` },
    ...(lab ? { class: ['pn', isBig(p) ? 'big' : null], 'aria-hidden': 'true', onClick: () => act.openPlace(p.id) } : { class: 'nm' }) }, p.name);
}

// A place: a plain dot and a thin selection ring a few px out (where you are and the route's places are coloured); a name that waits (no lab) rides inside,
// shown on hover, focus or select.
function placeNode(p, u, onTrip, sel, act, lab) {
  const big = isBig(p);
  const { r } = labelGeom(p, u);
  return svgEl('g', {
    class: ['pl', big ? 'big' : null, p.here ? 'at' : onTrip.has(p.id) ? 'ontrip' : null, sel === p.id ? 'sel' : null, p.visited ? null : 'far', p.guess ? 'guess' : null, lab ? null : 'lh', p.has ? 'grp' : null],
    dataset: { pl: p.id, ...(p.has ? { has: p.has.join(' ') } : {}) },
    role: 'button',
    tabindex: 0,
    'aria-label': p.has ? `${p.name.replace(/ · \d+$/, '')}, ${p.has.length} places here` : p.name,
    onClick: () => act.openPlace(p.id),
    onKeydown: e => { if (e.key === 'Enter' || e.key === ' ') act.openPlace(p.id); },
  },
  svgEl('circle', { class: 'hit', cx: p.x, cy: p.y, r: Math.max(r, 24 * u), fill: 'transparent' }),
  svgEl('circle', { class: 'ring', cx: p.x, cy: p.y, r: r + 4 * u }),
  svgEl('circle', { class: 'b', cx: p.x, cy: p.y, r }),
  lab ? null : nameText(p, u, null, act));
}

// The land and its grid: the old 0-1000 sheet, grown to hold every place (north up makes y negative).
function landBox(places) {
  const xs = [-500, 1500, ...places.map(p => p.x - 500), ...places.map(p => p.x + 500)];
  const ys = [-500, 1200, ...places.map(p => p.y - 500), ...places.map(p => p.y + 500)];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

// pick = { keep: ids whose labels must show }; lay = layoutGroups' answer (folded or fanned towns).
function drawSvg(world, vb, scale, state, act, pick, lay) {
  const u = 1 / scale;
  const byId = lay.pos;
  const to = id => lay.alias.get(id) ?? id;
  const tripPts = (world.trip?.placeIds ?? []).map(id => byId.get(id)).filter(Boolean);
  const onTrip = new Set((world.trip?.placeIds ?? []).map(to));
  const terrain = world.terrain ?? {};
  // A fanned town, its sub-places and the camps moved clear of it must show their names (they were spread out to be read), with the trip and the selected place; so must a folded town with a camp moved clear of it.
  const moved = lay.shown.filter(p => p.moved).map(p => (lay.fans.some(f => f.hub.id === p.moved) ? p.id : p.moved));
  const keep = new Set([...[...(pick.keep ?? [])].map(to), ...lay.fans.flatMap(f => [f.hub.id, ...f.subs.map(s => s.id)]), ...moved, ...lay.by]);
  const { labels, boxes, dots } = planLabels(lay.shown, vb, scale, { ...pick, keep });
  const names = planRegions(world.places, terrain.labels, vb, scale, boxes, dots);
  const grid = [];
  const land = landBox(world.places);
  const span = k => [Math.min(0, Math.floor(Math.min(...world.places.map(p => p[k])) / 100) * 100), Math.max(1000, Math.ceil(Math.max(...world.places.map(p => p[k])) / 100) * 100)];
  const [x0, x1] = span('x');
  const [y0, y1] = span('y');
  for (let i = x0; i <= x1; i += 100) grid.push(svgEl('path', { class: 'grid', d: `M${i} ${land.y}V${land.y + land.h}` }));
  for (let i = y0; i <= y1; i += 100) grid.push(svgEl('path', { class: 'grid', d: `M${land.x} ${i}H${land.x + land.w}` }));
  return svgEl('svg', { class: 'mp', viewBox: viewText(vb), preserveAspectRatio: 'xMidYMid slice', 'aria-label': 'Map' },
    svgEl('rect', { class: 'land', x: land.x, y: land.y, width: land.w, height: land.h }),
    grid,
    terrain.sea ? svgEl('path', { class: 'sea', d: terrain.sea }) : null,
    (terrain.rivers ?? []).map(d => svgEl('path', { class: 'river', d })),
    names.map(l => svgEl('text', { class: 'rgn', x: l.x, y: l.y, 'text-anchor': 'middle', style: { 'font-size': `${l.fs}px`, ...(l.italic ? { 'font-style': 'italic', 'letter-spacing': '.2em' } : {}) } }, l.text)),
    world.routes.map(rt => {
      const a = byId.get(rt.a);
      const b = byId.get(rt.b);
      return a && b ? svgEl('path', { class: rt.kind === 'track' ? 'track' : 'road', d: `M${a.x} ${a.y}L${b.x} ${b.y}` }) : null;
    }),
    tripPts.length > 1
      ? svgEl('path', { class: ['trip', world.trip.state === 'arrived' ? 'done' : null], d: `M${tripPts.map(p => `${p.x} ${p.y}`).join('L')}`, style: { 'stroke-width': 4 } })
      : null,
    lay.fans.map(f => f.subs.map(s => {
      const from = byId.get(f.up.get(s.id)) ?? f.hub;
      return svgEl('path', { class: ['spoke', from === f.hub ? null : 'hung'], d: `M${from.x} ${from.y}L${s.x} ${s.y}` });
    })),
    lay.shown.map(p => placeNode(p, u, onTrip, to(state.selected), act, labels.get(p.id))),
    svgEl('g', { class: 'names' }, lay.shown.filter(p => labels.has(p.id)).map(p => nameText(p, u, labels.get(p.id), act))));
}

const ARROWS = { n: '↑', s: '↓', w: '←', e: '→' };

// Counts of the places a fit left out that are off the map now, one per edge; a tap fits every place.
function offMap(far, vb, all) {
  const sides = new Map();
  for (const p of far) {
    const side = p.y < vb.y ? 'n' : p.y > vb.y + vb.h ? 's' : p.x < vb.x ? 'w' : p.x > vb.x + vb.w ? 'e' : null;
    if (side) sides.set(side, (sides.get(side) ?? 0) + 1);
  }
  return [...sides].map(([side, n]) => h('button', { type: 'button', class: 'offmap', dataset: { side }, onClick: all },
    `${n} ${n === 1 ? 'place' : 'places'} off the map ${ARROWS[side]}`));
}

/**
 * Builds the map from a world view-model; state = { selected }; act = { openPlace(id) }; ctx.width is the map's width before it is measured. The element
 * has zoom(dir: 1 in, -1 out), reset() (the opening view) and setTrip(place ids) (the route line). Null without places.
 */
export function mapCard(world, state, act, ctx = {}) {
  const places = world.places ?? [];
  if (!places.length) return null;
  const data = { places, routes: world.routes ?? [], trip: world.trip ?? null, terrain: world.terrain ?? null };
  const box = h('div', { class: 'mapbox', dataset: { map: 'box' } });
  const ratio = () => (box.clientWidth && box.clientHeight ? box.clientHeight / box.clientWidth : 0.7);
  const px = () => box.clientWidth || (typeof ctx.width === 'function' ? ctx.width() : ctx.width) || 0;
  const wide = () => px() || UNMEASURED_PX;
  const scale = vb => wide() / vb.w;
  const tripIds = () => data.trip?.placeIds ?? [];
  const limits = zoomLimits(places);
  const groups = groupPlaces(places);
  const room = () => roomOf(places, groups, wide(), wide() * ratio());
  // (the closest zoom is as close as the known places need to lie apart, true to scale, on a map this size)
  const reach = () => ({ min: room().closest, max: limits.max });
  const layAt = view => layoutGroups(places, groups, { ...view, h: view.w * ratio() }, scale(view), limits.min);
  let lay = null;
  let drawn = 0;   // the view's width at the last redraw
  let gestures = null;
  const view = { far: [] };   // places a fit left off the map (shown as counts at the edges)
  const opening = () => openingView(places, groups, { W: wide(), H: wide() * ratio(), tripIds: tripIds(), foot: footBox(box, wide(), wide() * ratio()) });
  let vb = opening();
  const fitTo = (pts, all) => {
    const fit = fitView(pts, { ratio: ratio(), px: px(), min: limits.min, all });
    vb = fit.box;
    view.far = fit.far;
  };
  const redraw = () => {
    vb.h = vb.w * ratio();
    lay = layAt(vb);
    drawn = vb.w;
    const here = lay.pos.get(places.find(p => p.here)?.id);
    const chips = offMap(view.far, vb, () => { fitTo(places, true); redraw(); });
    const W = vb.w * scale(vb);
    const H = vb.h * scale(vb);
    const avoid = chips.map(c => ({ n: { x: W / 2 - 110, y: 0, w: 220, h: 48 }, s: { x: W / 2 - 110, y: H - 48, w: 220, h: 48 }, w: { x: 0, y: H / 2 - 24, w: 200, h: 48 }, e: { x: W - 200, y: H / 2 - 24, w: 200, h: 48 } })[c.dataset.side]);
    const foot = footBox(box, W, H), bar = scaleBar(lay, vb, scale(vb), Number(world.kmPerUnit));
    avoid.push(...[foot, bar?.box].filter(Boolean));
    const pick = { keep: new Set([...tripIds(), state.selected].filter(Boolean)), avoid };
    box.replaceChildren(drawSvg(data, vb, scale(vb), state, act, pick, lay), ...(here ? [pulseRing(here, vb, scale(vb))] : []), ...chips, ...(bar ? [bar.el] : []));
    gestures?.sync();
  };
  // Called when a place sheet opens over the map (sheet = its panel): the map pans so the place stays in view above it.
  state.reveal = (id, sheet) => {
    const p = lay?.pos.get(id);
    const at = box.getBoundingClientRect?.();
    const cover = sheet?.getBoundingClientRect?.();
    if (!p || !at?.height || !cover?.height) return;
    const next = panAbove(vb, p, scale(vb), { top: cover.top - at.top, bottom: cover.bottom - at.top, left: cover.left - at.left, right: cover.right - at.left }, at.height);
    if (next) { vb = next; redraw(); }
  };
  const svgNow = () => box.querySelector('svg.mp');
  const bounds = landBox(places);
  gestures = attachMapGestures(box, {
    view: () => vb,
    base: () => fitView(places, { ratio: ratio(), px: px(), min: limits.min, all: true }).box,   // a finger pans while some place is out of view
    limits: reach,
    bounds: () => bounds,
    ratio,
    follow: (prev, next, from, to, hold) => followZoom(prev, next, { lay: layAt, W: wide(), from, to, hold }),
    apply: (next, settled) => {
      vb = next;
      if (settled || Math.max(vb.w / drawn, drawn / vb.w) > REDRAW) { redraw(); return; }
      svgNow()?.setAttribute('viewBox', viewText(vb));
      const ring = box.querySelector('.pulse');
      const here = lay?.pos.get(places.find(p => p.here)?.id);
      if (ring && here) placePulse(ring, here, vb, scale(vb));
    },
  });
  redraw();
  let fitted = false;
  if (typeof globalThis.ResizeObserver === 'function') {
    new globalThis.ResizeObserver(() => {
      if (!box.clientWidth) return;
      if (!fitted) {
        fitted = true;
        vb = opening();
      }
      redraw();
    }).observe(box);
  }
  const card = h('section', { class: 'map-card', dataset: { card: 'map' } }, box);
  // The view's width from which the town nearest to the middle is spread out.
  const close = () => {
    const mid = { x: vb.x + vb.w / 2, y: vb.y + vb.h / 2 }, { fansAt } = room();
    const town = places.filter(p => fansAt.has(p.id)).reduce((a, b) => (a && Math.hypot(a.x - mid.x, a.y - mid.y) <= Math.hypot(b.x - mid.x, b.y - mid.y) ? a : b), null);
    return Math.min(limits.min, town ? wide() / openScale(fansAt.get(town.id)) : Infinity);
  };
  card.zoom = dir => {
    const factor = pressZoom(dir, vb.w, close());
    gestures.zoomBy(factor, 0.5, 0.5, Math.min(vb.w, vb.w * factor) <= close() * 1.01);
  };
  card.reset = () => { vb = opening(); view.far = []; redraw(); };
  // The view as it is now, and back to it (the map window: opened re-fitted, closed back on the tab's own view).
  card.saveView = () => ({ vb: { ...vb }, far: view.far });
  card.restoreView = saved => { if (!saved) return; vb = { ...saved.vb }; view.far = saved.far; redraw(); };
  card.setTrip = ids => { data.trip = ids?.length ? { state: 'planned', placeIds: ids } : null; redraw(); };
  return card;
}
