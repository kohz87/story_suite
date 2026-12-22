// A fanned town growing to its true size as the map zooms in (map-grow.js, map-room.js), on the owner's pack with ten told places, at every zoom step and four map sizes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SAILS, SIZES, sailsWorld } from '../../helpers/sails.js';
import { groupPlaces, layoutGroups } from '../../../../ui/tabs/world/map-groups.js';
import { roomOf } from '../../../../ui/tabs/world/map-room.js';
import { childOffset } from '../../../../modules/atlas/atlas/domain-parts/places.js';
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

test('every other town of the pack grows the same way at every step', () => {
  // (Shackles City and Dustbell first fan at a scale where they are drawn smaller than life, so they have to catch up with the map: up to twice its pace)
  const shared = PLACES.filter(p => PLACES.some(q => q !== p && away(p, q) < 1e-6)).map(p => p.name);
  const room = roomOf(PLACES, groupPlaces(PLACES), 940, 860);
  for (const id of room.fansAt.keys()) {
    const town = PLACES.find(p => p.id === id);
    let last = null;
    for (const { s, dots } of steps(PLACES, town.name, 940, 860)) {
      for (const [a, b] of pairs([{ name: town.name, x: 0, y: 0 }, ...dots])) assert.ok(away(a, b) >= 26, `${a.name} and ${b.name} ${away(a, b)} px apart at ${s}`);
      if (last) {
        dots.forEach((p, i) => {
          const was = last.dots[i];
          assert.ok(away(p, was) <= 2 * (s / last.s - 1) * size(p) + 1e-6, `${p.name} jumps ${away(p, was)} px at ${s}`);
          assert.ok(size(p) >= size(was) - 1, `${p.name} goes back at ${s}`);
        });
        // (the three worlds on the point of the Auvoth Depths stand beside it, so their own distance says nothing)
        for (const w of wrong(dots.filter(p => !shared.includes(p.name)))) assert.ok(wrong(last.dots).has(w), `${w} at ${s}`);
      }
      last = { s, dots };
    }
  }
});

test('with ten guessed spots besides, all end at their points, none leaps, and dots cover each other on few steps only', () => {
  const more = Array.from({ length: 10 }, (_, i) => {
    const { dx, dy } = childOffset(`${SAILS} / Untold ${i}`);
    return { id: `u${i}`, name: `${SAILS} / Untold ${i}`, kind: 'spot', x: 40 + dx, y: -40 + dy, visited: true, here: false, guessed: true };
  });
  for (const [W, H] of SIZES) {
    const all = steps(sailsWorld(null, more), SAILS, W, H);
    let covered = 0;
    all.forEach(({ s, dots }, n) => {
      if (pairs(dots).some(([a, b]) => away(a, b) < 26)) covered += 1;
      // (a guess may have to turn half round the town, so it goes faster than a known place)
      if (n) dots.forEach((p, i) => assert.ok(away(p, all[n - 1].dots[i]) <= 3.5 * (s / all[n - 1].s - 1) * size(p) + 1e-6, `${p.name} at ${s}`));
    });
    assert.ok(covered <= all.length * 0.05, `${W}x${H}: ${covered} of ${all.length} steps`);
    assert.ok(all.at(-1).dots.every(p => p.exact && p.guess === p.name.includes('Untold')));
  }
});

test('a spot told a stone\'s throw from the centre, nearer than any zoom can part from the fan, comes in slowly at the last and ends true', () => {
  const well = { id: 'well', name: `${SAILS} / Well`, kind: 'spot', x: 40.005, y: -40, visited: true, here: false };
  const all = steps(sailsWorld(null, [well]), SAILS, 940, 860), at = all.map(l => l.dots.find(p => p.id === 'well'));
  at.forEach((p, i) => { if (i) assert.ok(size(at[i - 1]) - size(p) < 5, `${size(at[i - 1]) - size(p)} px at once`); });
  assert.ok(at.at(-1).exact && size(at.at(-1)) >= 47.9);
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

test('a town of untold spots only keeps them apart at every zoom, also with a camp told near it', () => {
  const town = { id: 't', name: 'Weir', kind: 'town', x: 10, y: 10, visited: true, here: false };
  const spots = Array.from({ length: 6 }, (_, i) => { const at = childOffset(`weir / spot ${i}`); return { id: `s${i}`, name: `Weir / Spot ${i}`, kind: 'spot', x: 10 + at.dx, y: 10 + at.dy, visited: true, here: false, guessed: true }; });
  const far = { id: 'far', name: 'Ford', kind: 'town', x: 60, y: 40, visited: true, here: false }, camp = { id: 'c', name: 'Camp', kind: 'wild', x: 10, y: 7, visited: true, here: false, outside: true };
  for (const [W, H] of SIZES) for (const more of [[], [camp]]) for (const step of steps([town, far, ...spots, ...more], 'Weir', W, H)) {
    if (!step.lay.fans.some(fan => fan.hub.id === 't')) continue;   // (still folded into its marker)
    const gap = Math.min(...pairs(step.dots).map(([a, b]) => away(a, b)));
    assert.ok(gap >= 26, `${W}, ${more.length}: ${Math.round(gap)} px at ${step.s}`);
  }
});
