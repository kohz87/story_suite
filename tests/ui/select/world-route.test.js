// The Route box's answers: one atlas calculation per travel type, the places along the way, boats only over water, and Nearby times on foot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { routeBetween, timesOnFoot, TRAVEL_TYPES } from '../../../ui/select/world-route.js';
import { withTravel } from '../../../ui/select/world-travel.js';

const places = [
  { id: 'bw', name: 'Bluewatch', x: 0, y: 0, here: true },
  { id: 'mp', name: 'Milepost Four', x: 3, y: 4, here: false },
  { id: 'kp', name: 'Kingfisher Post', x: 30, y: 40, here: false },
];
const routes = [{ id: 'r1', from: 'bw', to: 'mp', kind: 'north road' }, { id: 'r2', from: 'kp', to: 'mp', kind: 'north road' }];
const DAYS = { foot: '1.5 days', ride: '1 day', wagon: '2 days', boat: '1 day' };

function reader(asked = [], extra = {}) {
  return (name, args) => {
    if (name === 'atlas.routes') return extra.routes ?? routes;
    if (name !== 'atlas.travel') return null;
    asked.push(args);
    return extra.none ? null : { source: 'routes', hops: args.to === 'mp' ? ['r1'] : ['r1', 'r2'], text: DAYS[args.mode], ...(extra.banks && args.mode !== 'boat' ? { banks: extra.banks } : {}) };
  };
}

test('route: from, to, the way in words, one answer per travel type, half days as ½, and a boat only with water on the way', () => {
  const asked = [];
  const route = routeBetween(reader(asked), { from: places[0], to: places[2], places });
  assert.deepEqual([route.from, route.to, route.fromId, route.toId], ['Bluewatch', 'Kingfisher Post', 'bw', 'kp']);
  assert.deepEqual(route.path, ['bw', 'mp', 'kp']);
  assert.deepEqual(route.modes['On foot'], { time: '1½ days', via: 'by north road, via Milepost Four' });
  assert.equal(route.modes.Horse.time, '1 day');
  assert.deepEqual(route.modes.Boat, { time: 'no water route', via: '' });
  assert.deepEqual(asked.map(a => a.mode), ['foot', 'ride', 'wagon', 'boat']);
  assert.deepEqual(TRAVEL_TYPES, ['On foot', 'Horse', 'Cart', 'Boat']);
  const water = routeBetween(reader([], { routes: [{ ...routes[0], kind: 'river' }, routes[1]] }), { from: places[0], to: places[2], places });
  assert.equal(water.modes.Boat.time, '1 day');
});

test('a river followed on its bank road says so on foot, and by river for the boat', () => {
  const river = { routes: [{ ...routes[0], kind: 'river' }, routes[1]], banks: ['r1'] };
  const { modes } = routeBetween(reader([], river), { from: places[0], to: places[2], places });
  assert.equal(modes['On foot'].via, 'by north road and along the river road, via Milepost Four');
  assert.equal(modes.Boat.via, 'by river and north road, via Milepost Four');
  const only = routeBetween(reader([], { routes: [{ ...routes[0], kind: 'canal' }], banks: ['r1'] }), { from: places[0], to: places[1], places });
  assert.equal(only.modes['On foot'].via, 'along the canal road');
});

test('no route without both ends, to where you stand, or when the atlas cannot say', () => {
  assert.equal(routeBetween(reader(), { from: places[0], to: null, places }), null);
  assert.equal(routeBetween(reader(), { from: places[0], to: places[0], places }), null);
  assert.equal(routeBetween(reader([], { none: true }), { from: places[0], to: places[1], places }), null);
});

test('Nearby times are on foot; a row the atlas cannot time has none', () => {
  assert.deepEqual(timesOnFoot(reader(), [places[1]], 'bw'), [{ id: 'mp', name: 'Milepost Four', time: '1½ days' }]);
  assert.deepEqual(timesOnFoot(reader([], { none: true }), [places[1]], 'bw'), [{ id: 'mp', name: 'Milepost Four' }]);
});

test('the destination is the one asked for, else the journey\'s, else the nearest place; only reads are made', () => {
  const world = { places, unmapped: [], trip: null };
  assert.equal(withTravel(reader(), world).route.toId, 'mp');
  assert.equal(withTravel(reader(), { ...world, trip: { placeIds: ['bw', 'kp'] } }).route.toId, 'kp');
  assert.equal(withTravel(reader(), world, { to: 'kp' }).route.toId, 'kp');
  assert.equal(withTravel(reader(), world, { to: 'bw' }).route.toId, 'mp', 'where you stand is no destination');
  assert.deepEqual(withTravel(reader(), world).nearby.map(row => row.id), ['mp', 'kp']);
});
