// The order of distance on the map (map-room.js, map-outside.js, map-open.js): a town fans only when its wards and the camps round it are drawn nearer than every place that truly lies farther, at every zoom.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { installFakeDom } from '../../helpers/dom.js';
import { mapCard } from '../../../../ui/tabs/world/map.js';
import { groupPlaces, layoutGroups } from '../../../../ui/tabs/world/map-groups.js';
import { openingView } from '../../../../ui/tabs/world/map-open.js';
import { roomOf } from '../../../../ui/tabs/world/map-room.js';
import { zoomLimits } from '../../../../ui/tabs/world/map-view.js';

const pack = JSON.parse(readFileSync(new URL('../../../../examples/packs/arsveil-type0/pack.json', import.meta.url), 'utf8'));
const SAILS = 'Thousand Sails';
// Ten places a story told, as the atlas put them (y grows north there): [name, kind, x, y, the ward it was told from].
const TOLD = [
  ['Ledger River Willow-Flats', 'wild', 40, 40.104167], ['Ledger Towpath Willow-Copse', 'wild', 40, 41.25],
  ['Tallow-House', 'building', 39.989583, 39.947917, 'Hulkrow'], ["Bone-cutter's house", 'building', 40.015625, 39.947917, 'Hulkrow'],
  ["Cooper's Rest", 'building', 40, 40.079167, 'Kettle Row'], ['Bake-house', 'building', 40.074269, 40.162269, 'Lockhead'],
  ['Coal-lighters', 'ship', 40.089, 40.166583, 'Lockhead'], ['Rag Barge', 'vessel', 40, 39.96875, 'Hulkrow'],
  ["Sailmakers' Steps", 'spot', 40.16675, 40, 'River Yard'], ['Spice-Lighter', 'vessel', 40.089, 40.187417, 'Lockhead'],
];
const SIZES = [[362, 400], [362, 702], [940, 860], [1280, 700]];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function world(here) {
  const places = pack.content.places.filter(p => !p.hidden && Number.isFinite(p.x) && Number.isFinite(p.y)).map(p => ({ id: p.id ?? p.name, name: p.name, kind: p.kind ?? '', x: p.x, y: -p.y, visited: true, here: false }));
  const ward = name => places.find(p => p.name === `${SAILS} / ${name}`).id;
  for (const [name, kind, x, y, from] of TOLD) {
    const camp = kind === 'wild';
    places.push({ id: name, name: camp ? name : `${SAILS} / ${name}`, kind, x, y: -y, visited: true, here: false, ...(camp ? { outside: true } : { from: ward(from) }) });
  }
  if (here) places.find(p => p.name === here).here = true;
  return places;
}
const PLACES = world();
const GROUPS = groupPlaces(PLACES);
const { min, max } = zoomLimits(PLACES);
const TOWNS = PLACES.filter(p => !p.outside && !GROUPS.parent.has(p.id));
const layAt = (places, groups, W, H, w) => layoutGroups(places, groups, { x: 0, y: 0, w, h: (w * H) / W }, W / w, min);

test('at every zoom no camp or spot is drawn farther from its town than a place that truly lies farther; no town of the pack is an exception', () => {
  const wrong = new Set();
  const seen = new Set();
  for (const [W, H] of SIZES) {
    const room = roomOf(PLACES, GROUPS, W, H);
    for (let w = room.closest; w < max * 1.1; w *= 1.1) {
      const lay = layAt(PLACES, GROUPS, W, H, w);
      const fanned = new Map(lay.fans.map(f => [f.hub.id, f.subs]));
      for (const id of fanned.keys()) seen.add(`${W}x${H} ${id}`);
      for (const town of TOWNS) {
        const camps = room.homes.get(town.id) ?? [];
        const others = TOWNS.filter(q => q !== town);
        const own = [...(fanned.get(town.id) ?? []), ...camps];
        for (const p of own) {
          const truly = dist(PLACES.find(q => q.id === p.id), town), drawn = dist(lay.pos.get(p.id), town);
          for (const q of others) if (dist(q, town) > truly && drawn > dist(q, town) + 1e-9) wrong.add(`${W}x${H} ${town.name}: ${p.name} past ${q.name}`);
        }
        // nothing drawn round a fanned town covers another town's dot
        if (fanned.has(town.id)) for (const p of own) for (const q of others) if (dist(lay.pos.get(p.id), q) * (W / w) < 30 - 1e-6) wrong.add(`${W}x${H} ${p.name} on ${q.name}`);
        // the camps keep their own order
        for (let i = 1; i < camps.length; i += 1) if (dist(lay.pos.get(camps[i].id), town) < dist(lay.pos.get(camps[i - 1].id), town) - 1e-9) wrong.add(`${W}x${H} ${camps[i].name} before ${camps[i - 1].name}`);
        const outermost = Math.max(0, ...(fanned.get(town.id) ?? []).map(p => dist(p, town)));
        if (outermost) for (const c of camps) if (dist(lay.pos.get(c.id), town) < outermost) wrong.add(`${W}x${H} ${c.name} inside the fan of ${town.name}`);
      }
    }
    // each town with wards fans by the closest zoom
    const close = layAt(PLACES, GROUPS, W, H, room.closest);
    for (const town of TOWNS) if (GROUPS.subs.has(town.id) && !close.fans.some(f => f.hub.id === town.id)) wrong.add(`${W}x${H} ${town.name} never fans`);
  }
  assert.deepEqual([...wrong], []);
  assert.ok(seen.size >= 4 * [...GROUPS.subs.keys()].filter(id => TOWNS.some(t => t.id === id)).length);
});

test('zooming out from a fan folds it once, and a camp keeps its true bearing: nothing leaps to the other side', () => {
  const town = PLACES.find(p => p.name === SAILS), copse = PLACES.find(p => p.name === 'Ledger Towpath Willow-Copse');
  for (const [W, H] of SIZES) {
    const { closest } = roomOf(PLACES, GROUPS, W, H);
    let folded = false;
    for (let w = closest; w < max; w *= 1.05) {
      const lay = layAt(PLACES, GROUPS, W, H, w);
      const fan = lay.fans.some(f => f.hub.id === town.id);
      assert.ok(!(folded && fan), 'folds once');
      folded = !fan;
      const at = lay.pos.get(copse.id);
      assert.ok(Math.abs(at.x - town.x) < 1e-9 && at.y <= town.y, 'due north');
    }
    assert.ok(folded);
  }
});

test('it opens on the fanned town with you and its camps in view, and the camp nearer than the next town', () => {
  for (const here of [SAILS, 'Ledger Towpath Willow-Copse', `${SAILS} / Hulkrow`]) {
    const places = world(here), groups = groupPlaces(places);
    for (const [W, H] of [...SIZES, [960, 860]]) {
      const view = openingView(places, groups, { W, H });
      const lay = layAt(places, groups, W, H, view.w);
      const town = places.find(p => p.name === SAILS);
      const what = `${here} at ${W}x${H}`;
      assert.ok(lay.fans.some(f => f.hub.id === town.id), `${what}: fanned`);
      assert.ok(view.w >= roomOf(places, groups, W, H).closest - 1e-9, `${what}: a zoom the map has`);
      // (from a ward at the foot of the fan a short map cannot hold the camps north of it too: you come first)
      const camps = here.endsWith('Hulkrow') && H < 700 ? [] : places.filter(q => q.outside);
      for (const p of [places.find(q => q.here), ...camps]) {
        const at = lay.pos.get(p.id);
        const x = ((at.x - view.x) * W) / view.w, y = ((at.y - view.y) * W) / view.w;
        assert.ok(x >= 27 && x <= W - 27 && y >= 27 && y <= H - 27, `${what}: ${p.name} in view (${Math.round(x)}, ${Math.round(y)})`);
      }
      const oxbow = places.find(p => p.name === 'Oxbow Court');
      assert.ok(dist(lay.pos.get('Ledger Towpath Willow-Copse'), town) < dist(oxbow, town), `${what}: Oxbow Court lies past the camp`);
    }
  }
});

test('on the tab\'s low map you are in the middle in town, and from a camp the camps are in view with you', () => {
  for (const [W, H] of [[390, 220], [1280, 260]]) for (const here of [SAILS, 'Ledger Towpath Willow-Copse']) {
    const places = world(here), groups = groupPlaces(places), view = openingView(places, groups, { W, H });
    const lay = layAt(places, groups, W, H, view.w);
    const y = name => ((lay.pos.get(places.find(p => p.name === name).id).y - view.y) * W) / view.w;
    if (here === SAILS) assert.ok(Math.abs(y(here) - H / 2) < 1, `${W}: ${y(here)}`);
    else for (const name of [here, 'Ledger River Willow-Flats']) assert.ok(y(name) >= 27 && y(name) <= H - 27, `${W} ${name}: ${y(name)}`);
  }
});

test('on a phone the camps drawn round the fanned town have their names, and so has the folded town you are drawn beside', () => {
  installFakeDom();
  const c = mapCard({ places: world('Ledger Towpath Willow-Copse'), routes: [] }, { selected: null }, { openPlace: () => {} }, { width: 362 });
  Object.assign(c.querySelector('[data-map="box"]'), { clientWidth: 362, clientHeight: 702 });
  c.reset();
  const names = () => c.querySelectorAll('g.names text').map(t => t.textContent);
  for (const name of [SAILS, 'Ledger River Willow-Flats', 'Ledger Towpath Willow-Copse']) assert.ok(names().includes(name), name);
  for (let i = 0; i < 3; i += 1) c.zoom(-1);
  assert.ok(names().some(name => name.startsWith(`${SAILS} · `)), 'folded and named');
});

test('two towns too near for any zoom to clear: they fan at the closest zoom regardless, and the zoom stops there', () => {
  const twin = (id, x) => [{ id, name: id, kind: 'city', x, y: 0 }, ...Array.from({ length: 120 }, (_, i) => ({ id: `${id}${i}`, name: `${id} / Ward ${i}`, kind: 'district', x: x + 0.1 * Math.cos(i), y: 0.1 * Math.sin(i) }))];
  const places = [...twin('Left', 0), ...twin('Right', 1.8), { id: 'far', name: 'Far', kind: 'town', x: 900, y: 0 }, { id: 'off', name: 'Off', kind: 'town', x: 0, y: 900 }];
  const groups = groupPlaces(places);
  assert.deepEqual([...groups.subs.keys()], ['Left', 'Right']);
  const { closest } = roomOf(places, groups, 362, 400);
  const least = zoomLimits(places).min;
  const lay = w => layoutGroups(places, groups, { x: 0, y: 0, w, h: (w * 400) / 362 }, 362 / w, least);
  const [left, right] = lay(closest).fans;
  assert.ok(left && right);
  assert.ok(Math.max(...left.subs.map(p => dist(p, left.hub))) > dist(left.hub, right.hub) / 2, 'no room for both, yet both fan');
  assert.ok(closest >= least / 62, 'no closer than that');
  assert.equal(lay(closest * 1.1).fans.length, 0);
});

test('where the towns have room the closest zoom is what it was', () => {
  const places = [{ id: 'a', name: 'A', kind: 'city', x: 0, y: 0 }, { id: 'w', name: 'A / Ward', kind: 'district', x: 0.1, y: 0 }, { id: 'b', name: 'B', kind: 'town', x: 900, y: 0 }, { id: 'c', name: 'C', kind: 'town', x: 0, y: 900 }];
  for (const [W, H] of SIZES) assert.equal(roomOf(places, groupPlaces(places), W, H).closest, zoomLimits(places).min);
});
