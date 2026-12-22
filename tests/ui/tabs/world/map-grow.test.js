// A fanned town growing to its true size as the map zooms in (map-grow.js, map-room.js), on the owner's pack with ten told places, at every zoom step and four map sizes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SAILS, SIZES, sailsWorld } from '../../helpers/sails.js';
import { groupPlaces, layoutGroups } from '../../../../ui/tabs/world/map-groups.js';
import { roomOf } from '../../../../ui/tabs/world/map-room.js';
import { zoomLimits } from '../../../../ui/tabs/world/map-view.js';

const STEP = 1.05;
const size = p => Math.hypot(p.x, p.y);
const away = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Every step from the zoom that fans the town `name` to the closest: [{ s, lay, dots: [{ id, name, x, y (px from the town), far (its true units), off, truly }] }].
function steps(places, name, W, H) {
  const groups = groupPlaces(places), least = zoomLimits(places).min, room = roomOf(places, groups, W, H);
  const town = places.find(p => p.name === name), end = W / room.closest;
  const members = [...(groups.subs.get(town.id) ?? []), ...(room.homes.get(town.id) ?? [])];
  const out = [];
  for (let s = Math.max(room.fansAt.get(town.id), W / (least * 4)); ; s = Math.min(end, s * STEP)) {
    const lay = layoutGroups(places, groups, { x: 0, y: 0, w: W / s, h: H / s }, s, least);
    out.push({ s, lay, dots: members.map(p => {
      const at = lay.pos.get(p.id);
      return { id: p.id, name: p.name, x: (at.x - town.x) * s, y: (at.y - town.y) * s, far: away(p, town), off: lay.off.has(p.id), exact: at.x === p.x && at.y === p.y, guess: at.guess === true };
    }) });
    if (s >= end) return out;
  }
}
const pairs = list => list.flatMap((a, i) => list.slice(i + 1).map(b => [a, b]));
const wrong = dots => new Set(pairs(dots).flatMap(([a, b]) => { const [n, f] = a.far < b.far ? [a, b] : [b, a]; return n.far < f.far - 1e-9 && size(n) > size(f) + 0.5 ? [`${n.name} past ${f.name}`] : []; }));

const PLACES = sailsWorld();
for (const [W, H] of SIZES) {
  test(`${W}x${H}: each ward, spot and camp goes outward to its true point with no jump, and none hides another`, () => {
    const all = steps(PLACES, SAILS, W, H);
    let last = null;
    let true1 = false;
    for (const { s, dots, lay } of all) {
      for (const [a, b] of pairs([{ name: SAILS, x: 0, y: 0 }, ...dots])) assert.ok(away(a, b) >= 26, `${a.name} and ${b.name} ${away(a, b)} px apart at ${s}`);
      if (last) {
        dots.forEach((p, i) => {
          const was = last.dots[i], by = s / last.s - 1;
          // (a place at its true point moves by the zoom times its distance; on its way none goes much faster)
          assert.ok(away(p, was) <= 1.3 * by * size(p) + 1e-6, `${p.name} jumps ${away(p, was)} px at ${s}`);
          assert.ok(size(p) >= size(was) - 0.5, `${p.name} goes back at ${s}`);
          assert.ok(was.off || !p.off, `${p.name} leaves its true point at ${s}`);
        });
        for (const w of wrong(dots)) assert.ok(wrong(last.dots).has(w), `${w} at ${s}: the order only gets truer`);
      }
      if (true1) assert.ok(lay.toScale);
      true1 ||= lay.toScale;
      last = { s, dots };
    }
    assert.ok(all.length > 80 && wrong(all[0].dots).size > 0);
    assert.equal(wrong(last.dots).size, 0);
    assert.ok(last.dots.every(p => p.exact && !p.off), 'all at their true points');
    for (const [a, b] of pairs(last.dots)) assert.ok(away(a, b) >= 47.9, `${a.name} and ${b.name} can each be tapped`);
    const at = name => size(last.dots.find(p => p.name.endsWith(name)));
    assert.ok(at('Willow-Flats') < at('Lockhead'));
    assert.ok(all.at(-12).lay.toScale, 'true for a while before the closest');
  });
}

test('the city starts to grow with the first step in, not only once the map has caught up with the fan', () => {
  const [first, ...rest] = steps(PLACES, SAILS, 940, 860);
  const outer = list => size(list.dots.find(p => p.name.endsWith('Grand Bazaar')));   // the farthest ward leads
  const more = outer(rest.find(r => r.s > first.s * 2)) / outer(first);
  assert.ok(more > 1.2, String(more));
});

test('every town of the pack ends true to scale; what shares one point with another stands beside it, marked', () => {
  const groups = groupPlaces(PLACES), room = roomOf(PLACES, groups, 940, 860);
  const odd = [];
  for (const id of room.fansAt.keys()) {
    const town = PLACES.find(p => p.id === id), { dots } = steps(PLACES, town.name, 940, 860).at(-1);
    for (const p of dots) if (p.off) odd.push(p.name);
    for (const [a, b] of pairs([{ name: town.name, x: 0, y: 0 }, ...dots])) assert.ok(away(a, b) >= 47.9, `${a.name} and ${b.name}`);
  }
  const shared = PLACES.filter(p => PLACES.some(q => q !== p && away(p, q) < 1e-6)).map(p => p.name);
  for (const name of odd) assert.ok(shared.includes(name), name);
});

test('a guessed spot ends at its saved point, marked as a guess; before that it is not marked', () => {
  const guess = { id: 'guess', name: `${SAILS} / Hidden Loft`, kind: 'spot', x: 40.35, y: -40.2, visited: true, here: false, guessed: true };
  const all = steps(sailsWorld(null, [guess]), SAILS, 362, 702);
  const dots = list => list.dots.find(p => p.id === 'guess');
  assert.deepEqual([dots(all[0]).guess, dots(all.at(-1)).guess, dots(all.at(-1)).exact], [false, true, true]);
  assert.ok(all.at(-1).dots.every(p => p.id === 'guess' || !p.guess));
});
