// Tests the Route box's destination and the Nearby list: by map position, and by known roads when your own place has no position.
import test from 'node:test';
import assert from 'node:assert/strict';
import { withTravel } from '../../../ui/select/world-travel.js';

const trip = days => ({ days, text: `${days} days`, source: 'routes', hops: [] });
const DAYS = { b: 3, c: 1 };
const read = (name, args) => (name === 'atlas.routes' ? [] : name === 'atlas.travel' ? (DAYS[args.to] ? trip(DAYS[args.to]) : null) : null);

test('a place with no map position: Nearby is what the known roads reach, shortest first, and the route goes to the first', () => {
  const world = { places: [{ id: 'z', name: 'Far', x: 9, y: 9 }], unmapped: [{ id: 'a', name: 'Camp', here: true }, { id: 'b', name: 'Ford' }, { id: 'c', name: 'Mill' }] };
  const out = withTravel(read, world);
  assert.deepEqual(out.nearby.map(row => [row.name, row.time]), [['Mill', '1 days'], ['Ford', '3 days']]);
  assert.equal(out.route.toId, 'c');
});

test('a mapped place keeps the nearest by map position, and the place asked for is the destination', () => {
  const world = { places: [{ id: 'a', name: 'Camp', here: true, x: 0, y: 0 }, { id: 'b', name: 'Ford', x: 1, y: 0 }, { id: 'c', name: 'Mill', x: 5, y: 0 }], unmapped: [] };
  const out = withTravel(read, world, { to: 'c' });
  assert.deepEqual(out.nearby.map(row => row.name), ['Ford', 'Mill']);
  assert.equal(out.route.toId, 'c');
});
