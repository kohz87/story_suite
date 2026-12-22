// Places the story made out of town (map-outside.js, map-groups.js): never folded into a town, never a hub for others, drawn clear of it along the true bearing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { mapCard } from '../../../../ui/tabs/world/map.js';
import { openWorldEditor } from '../../../../ui/tabs/world/editor.js';
import { selectWorld } from '../../../../ui/select/world.js';
import { groupPlaces, layoutGroups } from '../../../../ui/tabs/world/map-groups.js';
import { openingView } from '../../../../ui/tabs/world/map-open.js';
import { zoomLimits } from '../../../../ui/tabs/world/map-view.js';

const P = (id, kind, x, y, extra = {}) => ({ id, name: id, kind, x, y, visited: true, here: false, ...extra });
const wards = Array.from({ length: 16 }, (_, i) => P(`Sails / W${i}`, 'district', 40 + 0.3 * Math.cos(i), -40 + 0.3 * Math.sin(i), { guessed: true }));
const FAR = [P('East End', 'town', 340, -40), P('South End', 'town', 40, 260)];
const camp = (id, x, y, extra) => P(id, 'wild', x, y, { outside: true, ...extra });
const town = (...more) => [P('Sails', 'capital', 40, -40), ...wards, ...more, ...FAR];
const PX = 1000;
function lay(places, wide = 1) {
  const min = zoomLimits(places).min, w = min * wide, scale = PX / w;
  return { min, scale, ...layoutGroups(places, groupPlaces(places), { x: 40 - w / 2, y: -40 - w / 2, w, h: w }, scale, min) };
}
const angle = p => Math.atan2(p.y + 40, p.x - 40);
const px = (l, a, b) => Math.hypot(a.x - b.x, a.y - b.y) * l.scale;

test('a camp next to a town is no part of it and takes in nothing; without the flag it folds as before', () => {
  const places = town(camp('North Camp', 40, -40.2), P('Old Post', 'outpost', 40, -40.1));
  const { parent } = groupPlaces(places);
  assert.equal(parent.get('North Camp'), undefined);
  assert.equal(parent.get('Old Post'), 'Sails');
  assert.equal(groupPlaces([camp('Lone Camp', 0, 0), P('Hut', 'hut', 0, 0.01), ...FAR]).parent.size, 0);
  assert.equal(groupPlaces(town(P('North Camp', 'wild', 40, -40.2))).parent.get('North Camp'), 'Sails');
});

test('folded or fanned, it is drawn clear of the town at its true bearing, its data as it was; a far one is not moved', () => {
  // (4: the zoom at which the town fans; closer in it grows to its true size, and a camp as near as its wards ends among them: map-grow.test.js)
  for (const [wide, d] of [[4, 0.3], [6, 4]]) {
    const north = camp('North Camp', 40, -40 - d), ne = camp('NE Camp', 40 + d, -40 - d), far = camp('Far Camp', 40, -140);
    const l = lay(town(north, ne, far), wide);
    const ring = l.fans[0] ? px(l, l.fans[0].hub, l.fans[0].subs[0]) : 0;
    assert.equal(l.fans.length, wide === 4 ? 1 : 0);
    for (const place of [north, ne]) {
      const drawn = l.pos.get(place.id);
      assert.ok(Math.abs(angle(drawn) - angle(place)) < 1e-9, 'the true bearing');
      assert.ok(px(l, drawn, { x: 40, y: -40 }) >= (ring ? ring + 30 : 30) - 1e-6);
      assert.ok(l.shown.every(o => o === drawn || px(l, o, drawn) >= 30 - 1e-6), 'covers nothing');
    }
    assert.equal(l.pos.get('Far Camp'), far);
    assert.deepEqual([north.x, north.y], [40, -40 - d]);
  }
});

test('two on one bearing, two on the town\'s very point and two on one another do not cover each other, the nearer one nearer', () => {
  const l = lay(town(camp('A', 40, -40.2), camp('B', 40, -40.4), camp('C', 40, -40), camp('D', 40, -40)));
  const at = ['A', 'B', 'C', 'D'].map(id => l.pos.get(id));
  for (let i = 0; i < 4; i += 1) for (let j = i + 1; j < 4; j += 1) assert.ok(px(l, at[i], at[j]) >= 30 - 1e-6);
  assert.ok(at[0].y > at[1].y, 'B is farther north');
  const pair = lay(town(camp('E', 140, -140), camp('F', 140, -140)));
  assert.ok(px(pair, pair.pos.get('E'), pair.pos.get('F')) >= 30 - 1e-6);
});

test('zoomed out, a camp that is one spot with its town goes into the town\'s marker with its rooms, and none drifts off through a crowd', () => {
  const crowd = Array.from({ length: 200 }, (_, i) => P(`T${i}`, 'town', 40 + ((i * 7) % 40) - 20, -45 - (i % 100)));
  const l = lay(town(camp('Copse', 40, -41.25, { here: true }), P('Copse / Tent', 'tent', 40, -41.26), camp('Mill Camp', 40, -44), ...crowd), 6);
  const marker = l.pos.get('Copse');
  assert.ok(marker.name.startsWith('Sails · ') && marker.here);
  assert.deepEqual([marker.x, marker.y, l.alias.get('Copse'), l.alias.get('Copse / Tent')], [40, -40, 'Sails', 'Sails']);
  const mill = l.pos.get('Mill Camp');
  assert.ok(px(l, mill, { x: 40, y: -40 }) <= 30 + 16 * 6 + 1e-6, 'near its town');
});

test('its own rooms fold into it and go where it is drawn; the town still fans with a camp beside it', () => {
  const l = lay(town(camp('North Camp', 40, -40.3), P('North Camp / Tent', 'tent', 40, -40.35)), 1.5);
  assert.equal(l.fans[0].hub.id, 'Sails');
  assert.equal(l.alias.get('North Camp / Tent') ?? l.fans[1]?.hub.id, 'North Camp');
});

test('a list with no place out of town is drawn as the towns alone are, in the same order', () => {
  const l = lay(town(), 6);
  assert.deepEqual(l.shown.map(p => p.id), ['Sails', 'East End', 'South End']);
});

test('the map opens with you, your town and its wards in view, not under the edge of a short map', () => {
  installFakeDom();
  const c = mapCard({ places: town(camp('North Camp', 40, -40.3, { here: true })), routes: [] }, { selected: null }, { openPlace: () => {} }, { width: 390 });
  const [x, y, w, h] = c.querySelector('svg.mp').getAttribute('viewBox').split(' ').map(Number);
  const dot = c.querySelector('g.pl[data-pl="North Camp"]').querySelector('circle.b');
  const pad = (27 * w) / 390, cx = Number(dot.getAttribute('cx')), cy = Number(dot.getAttribute('cy'));
  assert.ok(cx >= x + pad && cx <= x + w - pad && cy >= y + pad && cy <= y + h - pad);
  assert.ok(c.querySelectorAll('path.spoke').length >= 16, 'the town is fanned');
});

test('a camp far from its nearest town opens centred on you', () => {
  const places = town(camp('Far Camp', 40, -100, { here: true }));
  const v = openingView(places, groupPlaces(places), { W: 390, H: 400 });
  assert.ok(Math.abs(v.x + v.w / 2 - 40) < 1e-9 && Math.abs(v.y + v.h / 2 + 100) < 1e-9);
});

test('the flags and the words reach the page, and the Edit shows the words with a hint', () => {
  const row = { id: 'a', name: 'Copse', kind: 'wild', region: '', x: 1, y: 2, visited: true, here: false };
  const [told, plain] = selectWorld({ atlasView: { places: [{ ...row, outside: true, guessed: true, told: '12 km north of Sails' }, { ...row, id: 'b' }] } }).places;
  assert.deepEqual([told.outside, told.guessed, told.told, 'outside' in plain, 'guessed' in plain, 'told' in plain], [true, true, '12 km north of Sails', false, false, false]);
  installFakeDom();
  const win = openWorldEditor({ command: async () => ({ ok: true }) }, { kind: 'place', id: 'a', current: { name: 'Copse', at: '12 km north of Sails' } });
  assert.ok(win.body.querySelectorAll('input').some(input => input.value === '12 km north of Sails'));
  assert.match(win.body.textContent, /Where it lies.*Like 300 m east of Lockhead, or 12 km north of Thousand Sails\./);
});
