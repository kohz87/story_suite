// The ring of a fanned town (map-ring.js): known sub-places at their true bearing, guessed ones between, no two too close, the known ones' order kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ringAngles, ringPx } from '../../../../ui/tabs/world/map-ring.js';

const HUB = { id: 'h', name: 'Sails', x: 40, y: -40 };
const DEG = Math.PI / 180;
const spot = (i, deg, far = 0.1) => (deg === null ? { id: `s${i}`, x: 40.3, y: -40.1, guessed: true } : { id: `s${i}`, x: 40 + far * Math.cos(deg * DEG), y: -40 + far * Math.sin(deg * DEG) });
const make = list => list.map((deg, i) => spot(i, deg));
const turned = a => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
const apart = (a, b) => Math.min(turned(a - b), turned(b - a));
const degrees = list => list.map(a => Math.round(turned(a) / DEG));

function check(subs, label) {
  const R = ringPx(HUB, subs), angles = ringAngles(HUB, subs);
  assert.ok(angles.every(Number.isFinite), label);
  for (let i = 0; i < angles.length; i += 1) for (let j = i + 1; j < angles.length; j += 1) assert.ok(2 * R * Math.sin(apart(angles[i], angles[j]) / 2) >= 50 - 1e-6, `${label}: ${i} and ${j}`);
  return angles;
}

test('a town with no known sub-place keeps the even slots, below-right to above-right; a lone one sits above', () => {
  assert.deepEqual(degrees(ringAngles(HUB, make([null, null, null, null, null, null]))), [30, 90, 150, 210, 270, 330]);
  assert.deepEqual(ringAngles(HUB, make([null])), [-Math.PI / 2]);
  assert.deepEqual([ringPx(HUB, make([null])), ringPx(HUB, make([null, null, null])), Math.round(ringPx(HUB, make(Array(16).fill(null))))], [56, 56, 144]);
  assert.deepEqual(degrees(ringAngles(HUB, [{ id: 'a', x: 40, y: -40 }, { id: 'b', x: 40, y: -40 }])), [30, 330], 'a pack ward on the town\'s own point has no bearing');
});

test('known ones sit at their true bearing and the guessed fill the room between, off the name\'s arc', () => {
  const list = [null, 100, null, 200, null, 290, null, null];
  const angles = degrees(check(make(list), 'eight'));
  assert.deepEqual([angles[1], angles[3], angles[5]], [100, 200, 290]);
  for (const [i, deg] of list.entries()) if (deg === null) assert.ok(angles[i] >= 29 && angles[i] <= 331, `${i} at ${angles[i]}`);
  assert.deepEqual(degrees(check(make([10]), 'one')), [10], 'a lone known one too');
  assert.equal(degrees(check(make([5, null, null, 180]), 'arc'))[0], 5, 'a true bearing in the name\'s arc is kept');
});

test('crowded: shifted along the ring as little as the gap needs, the known ones\' order round the town kept', () => {
  const angles = degrees(check(make([150, 152, 151, 153]), 'crowd'));
  assert.ok(angles[0] < angles[2] && angles[2] < angles[1] && angles[1] < angles[3], String(angles));
  assert.ok(Math.abs((angles[0] + angles[3]) / 2 - 151.5) <= 1, 'spread to both sides');
  const same = degrees(check(make([90, 90, 90]), 'same'));
  assert.ok(same[0] < same[1] && same[1] < same[2], 'the list order for one bearing');
  check(make([359, 1, 0, 2]), 'across the cut');
});

test('any mix of 2 to 30 sub-places keeps the gap, the order and the same answer', () => {
  let seed = 7;
  const next = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  for (let run = 0; run < 3000; run += 1) {
    const n = 1 + Math.floor(next() * 30), share = next(), narrow = next() < 0.3 ? 40 : 360;
    const list = Array.from({ length: n }, () => (next() < share ? next() * narrow : null));
    const angles = check(make(list), JSON.stringify(list));
    assert.deepEqual(ringAngles(HUB, make(list)), angles);
    const known = list.map((deg, i) => ({ deg, i })).filter(e => e.deg !== null).sort((a, b) => a.deg - b.deg);
    const turns = known.map((e, i) => turned(angles[known[(i + 1) % known.length].i] - angles[e.i])).reduce((sum, t) => sum + t, 0);
    if (known.length > 1) assert.ok(Math.abs(turns - 2 * Math.PI) < 1e-6, `order kept: ${JSON.stringify(list)}`);
  }
});
