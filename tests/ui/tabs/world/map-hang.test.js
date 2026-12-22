// Spots told from a ward on a fanned town (map-hang.js): by their ward, on their true bearing, nothing covering anything, every name shown on a phone too.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { mapCard } from '../../../../ui/tabs/world/map.js';
import { fanOf } from '../../../../ui/tabs/world/map-hang.js';
import { ringPx } from '../../../../ui/tabs/world/map-ring.js';
import { groupPlaces, layoutGroups } from '../../../../ui/tabs/world/map-groups.js';
import { planLabels } from '../../../../ui/tabs/world/map-labels.js';
import { zoomLimits } from '../../../../ui/tabs/world/map-view.js';

// The capital of the owner's pack with its wards, as the page has them (y grows down), and eight spots told from four of the wards.
const P = (id, name, x, y, more = {}) => ({ id, name, kind: 'district', region: 'Heartland', x, y, visited: true, here: false, danger: 'safe', ...more });
const WARDS = [['council', 'Council Quay', -0.2, -0.1], ['bazaar', 'Grand Bazaar', 0.2, 0.2], ['hulkrow', 'Hulkrow', 0, 0], ['lockhead', 'Lockhead', 0.1, -0.2],
  ['yard', 'River Yard', 0.3, 0], ['charter', 'Charter Rise', -0.1, 0.2], ['kettle', 'Kettle Row', 0, -0.1], ['westgate', 'Westgate', -0.3, 0.1]];
const SPOTS = [['vane', "Vane's Spice-Lighter", 'lockhead', 0, -0.01], ['oxbow', 'Oxbow coal-lighters', 'lockhead', 0, 0.01], ['bake', 'Grain-wharf bake-house', 'lockhead', -0.015, 0.015],
  ['steps', "Sailmakers' Steps", 'yard', -0.031, 0], ['bone', "Bone-cutter's house", 'hulkrow', 0.016, 0], ['barge', 'Rag Barge', 'hulkrow', 0, -0.021],
  ['tallow', 'Abandoned Tallow-House', 'hulkrow', -0.01, 0], ['rest', "Cooper's Rest", 'kettle', 0, 0.021]];
function city({ hulkrow = [0, 0], spots = SPOTS } = {}) {
  const wards = WARDS.map(([id, name, x, y]) => P(id, `Thousand Sails / ${name}`, 40 + (id === 'hulkrow' ? hulkrow[0] : x), -40 + (id === 'hulkrow' ? hulkrow[1] : y)));
  const all = [P('town', 'Thousand Sails', 40, -40, { kind: 'capital', here: true }), ...wards];
  for (const [id, name, from, dx, dy] of spots) { const up = all.find(p => p.id === from); all.push(P(id, `Thousand Sails / ${name}`, up.x + dx, up.y + dy, { from, told: 'x' })); }
  return [...all, P('far', 'Farhold', 160, 60, { kind: 'city' }), P('weir', 'Weir', 70, -30, { kind: 'town' })];
}
function drawn(places, W, H) {
  const min = zoomLimits(places).min, scale = W / min;
  const vb = { x: 40 - min / 2, y: -40 - H / scale / 2, w: min, h: H / scale };
  const lay = layoutGroups(places, groupPlaces(places), vb, scale, min);
  const fan = lay.fans.find(f => f.hub.id === 'town');
  const { labels, boxes } = planLabels(lay.shown, vb, scale, { keep: new Set([fan.hub.id, ...fan.subs.map(s => s.id)]) });
  return { fan, labels, boxes, px: id => { const p = lay.pos.get(id); return { x: (p.x - vb.x) * scale, y: (p.y - vb.y) * scale }; } };
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const turn = (a, b) => Math.abs(((a - b) * 180 / Math.PI + 540) % 360 - 180);
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

for (const [label, options] of [['Hulkrow at the town\'s own point', {}], ['Hulkrow told 500 m south', { hulkrow: [0, 0.052] }]]) {
  for (const [W, H] of [[362, 702], [362, 400], [1250, 702]]) {
    test(`${label}, ${W} x ${H} px: each spot by its ward, dots apart, every name shown and none on another`, () => {
      const places = city(options);
      const { fan, labels, boxes, px } = drawn(places, W, H);
      const dots = [fan.hub, ...fan.subs].map(p => ({ id: p.id, ...px(p.id) }));
      dots.forEach((a, i) => dots.slice(i + 1).forEach(b => assert.ok(dist(a, b) >= 48 - 1e-6, `${a.id} and ${b.id}: ${dist(a, b)} px`)));
      for (const d of dots) assert.ok(d.x > 0 && d.x < W && d.y > 0 && d.y < H, `${d.id} is on the map`);
      for (const [id, , ward, dx, dy] of SPOTS) {
        assert.equal(fan.up.get(id), ward);
        const a = px(ward), b = px(id);
        assert.ok(dist(a, b) <= 90.01, `${id} is ${dist(a, b)} px from its ward`);
        assert.ok(turn(Math.atan2(b.y - a.y, b.x - a.x), Math.atan2(dy, dx)) <= 22.5, `${id} lies the told way`);
      }
      for (const p of [fan.hub, ...fan.subs]) assert.ok(labels.has(p.id), `${p.name} is named`);
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach(b => assert.ok(!hit(a, b), 'names overlap')));
    });
  }
}

test('with room it is the true bearing exactly, and the line goes to the ward, not to the town', () => {
  const places = city({ spots: SPOTS.filter(([id]) => id === 'bone') });
  const { px } = drawn(places, 1250, 702);
  assert.ok(Math.abs(px('bone').y - px('hulkrow').y) < 1e-6 && px('bone').x > px('hulkrow').x);
  installFakeDom();
  const card = mapCard({ places, routes: [] }, { selected: null }, { openPlace: () => {} }, { width: 1000 });
  for (let i = 0; i < 20; i += 1) card.zoom(1);
  const at = id => { const c = card.querySelector(`g.pl[data-pl="${id}"] circle.b`); return `${c.getAttribute('cx')} ${c.getAttribute('cy')}`; };
  const lines = card.querySelectorAll('path.hung').map(p => p.getAttribute('d'));
  assert.deepEqual(lines, [`M${at('hulkrow')}L${at('bone')}`]);
  assert.equal(card.querySelectorAll('path.spoke').length, 9, 'the eight wards and the one spot');
});

test('a chain hangs link by link; several the same way on one ward stay apart', () => {
  const spots = [['a', 'A', 'hulkrow', 0.01, 0], ['b', 'B', 'a', 0.01, 0], ['c', 'C', 'b', 0, 0.01], ...[1, 2, 3, 4].map(n => [`n${n}`, `N${n}`, 'westgate', -0.01 * n, 0])];
  const { fan, px } = drawn(city({ spots }), 1250, 702);
  assert.deepEqual(['a', 'b', 'c'].map(id => fan.up.get(id)), ['hulkrow', 'a', 'b']);
  const dots = [fan.hub, ...fan.subs].map(p => px(p.id));
  dots.forEach((a, i) => dots.slice(i + 1).forEach(b => assert.ok(dist(a, b) >= 48 - 1e-6)));
});

test('without such spots the ring is as it was; a loop or a ward that is not there keeps a spot on the ring', () => {
  const hub = { id: 'h', x: 0, y: 0 };
  const plain = [{ id: 'a', x: 1, y: 0 }, { id: 'b', x: 0, y: 1 }, { id: 'c', x: 0, y: 0 }];
  assert.ok(Math.abs(fanOf(hub, plain).reach - ringPx(hub, plain)) < 1e-9);
  assert.equal(fanOf(hub, plain), fanOf(hub, plain), 'worked out once');
  const odd = [{ id: 'a', x: 1, y: 0, from: 'b' }, { id: 'b', x: 0, y: 1, from: 'a' }, { id: 'c', x: 0, y: -1, from: 'gone' }];
  assert.equal(fanOf(hub, odd).up.size, 0);
  assert.equal(fanOf(hub, odd).at.size, 3);
});
