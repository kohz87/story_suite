// The map card over its whole zoom range: the buttons' steps, the place zoomed in on staying in view, the scale bar, guessed dots, the "You are here" label kept clear, and a place brought into view.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { SAILS, SIZES, sailsWorld } from '../../helpers/sails.js';
import { mapCard } from '../../../../ui/tabs/world/map.js';
import { footBox, scaleLength } from '../../../../ui/tabs/world/map-corners.js';
import { followZoom, pressZoom } from '../../../../ui/tabs/world/map-hold.js';
import { groupPlaces, layoutGroups, panAbove } from '../../../../ui/tabs/world/map-groups.js';
import { openingView } from '../../../../ui/tabs/world/map-open.js';
import { roomOf } from '../../../../ui/tabs/world/map-room.js';
import { mapFrame } from '../../../../ui/tabs/world/world-map-frame.js';
import { zoomLimits } from '../../../../ui/tabs/world/map-view.js';

const COPSE = 'Ledger Towpath Willow-Copse';
const GUESS = { id: 'guess', name: `${SAILS} / Hidden Loft`, kind: 'spot', x: 40.35, y: -40.2, visited: true, here: false, guessed: true };
function card({ W = 940, H = 860, here = COPSE, more = [], km = 9.6 } = {}) {
  installFakeDom();
  const places = sailsWorld(here, more);
  const el = mapCard({ places, routes: [], kmPerUnit: km }, { selected: null }, { openPlace: () => {} }, { width: W });
  mapFrame(el, { youLabel: `You are here · ${here}` });
  Object.assign(el.querySelector('[data-map="box"]'), { clientWidth: W, clientHeight: H });
  el.reset();
  const view = () => { const [x, y, w, h] = el.querySelector('svg.mp').getAttribute('viewBox').split(' ').map(Number); return { x, y, w, h }; };
  const inView = () => { const v = view(); return el.querySelectorAll('g.pl circle.b').filter(c => { const x = Number(c.getAttribute('cx')), y = Number(c.getAttribute('cy')); return x > v.x && x < v.x + v.w && y > v.y && y < v.y + v.h; }).length; };
  return { el, places, view, inView, bar: () => el.querySelector('.mapscale') };
}

test('a dozen presses go from the opening view to the closest, something in view at each; as many out fold the town again', () => {
  for (const [W, H] of SIZES) {
    const c = card({ W, H });
    const open = c.view().w;
    let n = 0;
    for (let w = Infinity; c.view().w < w && n < 30; n += 1) { w = c.view().w; assert.ok(c.inView() >= 1, `${W}: press ${n}`); c.el.zoom(1); }
    assert.ok(n <= 12, `${n} presses`);
    assert.ok(open / c.view().w > 100);
    for (let i = 0; i < n + 2; i += 1) c.el.zoom(-1);
    assert.ok(c.el.querySelectorAll('g.names text').some(t => t.textContent.startsWith(`${SAILS} · `)), 'folded');
  }
  assert.equal(pressZoom(1, 10, 20) * pressZoom(-1, 5, 20), 1, 'one out undoes one in');
  assert.deepEqual([pressZoom(1, 100, 20), pressZoom(-1, 100, 20)], [0.75, 1.33], 'over the whole land as before');
});

test('the scale bar shows once all in view is true to scale, never on the fan, and not without a known scale', () => {
  const c = card();
  assert.equal(c.bar(), null);
  for (let i = 0; i < 14; i += 1) c.el.zoom(1);
  assert.match(c.bar().textContent, /^\d+ m$/);
  assert.match(c.bar().getAttribute('aria-label'), /^Scale: this bar is \d+ m$/);
  for (let i = 0; i < 6; i += 1) c.el.zoom(-1);
  assert.equal(c.bar(), null, 'the city is larger than life again');
  const none = card({ km: null });
  for (let i = 0; i < 14; i += 1) none.el.zoom(1);
  assert.equal(none.bar(), null);
  assert.deepEqual([scaleLength(0.005), scaleLength(0.02), scaleLength(0.0099)].map(s => [s.text, Math.round(s.px)]), [['500 m', 100], ['2 km', 100], ['500 m', 51]]);
});

test('a zoom about the pointer is the plain one where the map is true, and follows the drawn place where the town is larger than life', () => {
  const places = sailsWorld(), groups = groupPlaces(places), W = 940, H = 860, least = zoomLimits(places).min;
  const lay = vb => layoutGroups(places, groups, { ...vb, h: (vb.w * H) / W }, W / vb.w, least);
  const about = (id, s, k, off) => {
    const v0 = { w: W / s, h: H / s }, p = lay(v0).pos.get(id);
    const prev = { ...v0, x: p.x - v0.w / 2 + off / s, y: p.y - v0.h / 2 };   // the pointer (the middle) is `off` px right of the place
    const w = prev.w / k, next = { x: prev.x + (prev.w - w) / 2, y: prev.y + (prev.h - prev.h / k) / 2, w, h: prev.h / k };
    const got = followZoom(prev, next, { lay, W, from: { fx: 0.5, fy: 0.5 } }), q = lay(got).pos.get(id);
    return { next, got, px: ((q.x - got.x) * W) / got.w - W / 2 };
  };
  const ward = places.find(p => p.name === `${SAILS} / Lockhead`).id;
  const fan = about(ward, 60, 1.5, 0);
  assert.ok(Math.abs(fan.px) < 1e-6, 'the ward under the pointer stays there');
  const near = about(ward, 11000, 1.05, 10);
  assert.ok(Math.abs(near.got.x - near.next.x) * 11000 < 1e-3 && Math.abs(near.got.y - near.next.y) * 11000 < 1e-3);
});

test('wheeling in beside a ward, its gap to the pointer stays small all the way until it is true, so it never leaves the view', () => {
  const places = sailsWorld(), groups = groupPlaces(places), least = zoomLimits(places).min;
  for (const [W, H] of [[940, 860], [362, 702]]) {
    const lay = vb => layoutGroups(places, groups, { ...vb, h: (vb.w * H) / W }, W / vb.w, least);
    const town = places.find(p => p.name === SAILS), { fansAt, closest } = roomOf(places, groups, W, H);
    for (const name of ['Lockhead', 'Westgate', 'Grand Bazaar']) {
      const id = places.find(p => p.name === `${SAILS} / ${name}`).id;
      let vb = { w: W / fansAt.get(town.id) }; vb.h = (vb.w * H) / W;
      const p = lay({ ...vb, x: 0, y: 0 }).pos.get(id);
      vb = { ...vb, x: p.x - vb.w / 2 + (12 * vb.w) / W, y: p.y - vb.h / 2 };
      while (vb.w > closest * 1.001) {
        const w = Math.max(closest, vb.w / 1.1), next = { x: vb.x + (vb.w - w) / 2, y: vb.y + ((vb.w - w) * H) / W / 2, w, h: (w * H) / W };
        const was = lay(vb).off.has(id);
        vb = followZoom(vb, next, { lay, W, from: { fx: 0.5, fy: 0.5 } });
        const q = lay(vb).pos.get(id), gap = Math.hypot(((q.x - vb.x) * W) / vb.w - W / 2, ((q.y - vb.y) * W) / vb.w - H / 2);
        assert.ok(gap <= 60, `${W} ${name}: ${Math.round(gap)} px at ${vb.w} (${was ? 'larger than life' : 'true'})`);
      }
    }
  }
});

test('a guessed dot is marked once the town is true to scale and not on the fan', () => {
  const c = card({ here: GUESS.name, more: [GUESS] });
  const marked = () => c.el.querySelectorAll('g.pl.guess').map(g => g.dataset.pl);
  assert.deepEqual(marked(), []);
  for (let i = 0; i < 14; i += 1) c.el.zoom(1);
  assert.ok(marked().includes('guess'));
});

test('the opening view keeps you, the camps and the wards clear of the label at the foot', () => {
  const places = sailsWorld(COPSE), groups = groupPlaces(places), town = places.find(p => p.name === SAILS), least = zoomLimits(places).min;
  for (const [W, H] of [[362, 702], [932, 782], [1280, 700]]) {
    const foot = { x: 8, y: H - 33, w: 318, h: 25 };
    const v = openingView(places, groups, { W, H, foot });
    const lay = layoutGroups(places, groups, v, W / v.w, least);
    const fan = lay.fans.find(f => f.hub.id === town.id);
    for (const p of [town, ...fan.subs, ...places.filter(q => q.outside).map(q => lay.pos.get(q.id))]) {
      const x = ((p.x - v.x) * W) / v.w, y = ((p.y - v.y) * W) / v.w;
      assert.ok(!(x > foot.x - 6 && x < foot.x + foot.w + 6 && y > foot.y - 6 && y < foot.y + foot.h + 6), `${W}: ${p.name} at ${Math.round(x)}, ${Math.round(y)}`);
    }
  }
  // the tab's low map: with the label too you stay near the middle in town, and in view from the camp
  for (const here of [SAILS, COPSE]) {
    const low = sailsWorld(here), v = openingView(low, groupPlaces(low), { W: 390, H: 220, foot: { x: 8, y: 187, w: 318, h: 25 } });
    const p = layoutGroups(low, groupPlaces(low), v, 390 / v.w, least).pos.get(low.find(q => q.here).id);
    const x = ((p.x - v.x) * 390) / v.w, y = ((p.y - v.y) * 390) / v.w;
    assert.ok(Math.abs(x - 195) <= 33 && y >= 27 && y <= 193, `${here}: ${x}, ${y}`);
  }
  const c = card({ W: 362, H: 702 });
  const box = footBox(c.el.querySelector('[data-map="box"]'), 362, 702);
  assert.ok(box && box.w > 200 && box.w <= 346 && box.y + box.h <= 702, 'the label found from the map, sized from its words');
});

test('a place off the side of a close view is brought to the middle, above the sheet', () => {
  const vb = { x: 0, y: 0, w: 1, h: 0.56 }, cover = { top: 300, bottom: 560, left: 0, right: 1000 };
  const next = panAbove(vb, { x: 5, y: -3 }, 1000, cover, 560);
  assert.deepEqual([(5 - next.x) * 1000, Math.round((-3 - next.y) * 1000)], [500, 150]);
  assert.equal(panAbove(vb, { x: 0.5, y: 0.1 }, 1000, cover, 560), null);
});
