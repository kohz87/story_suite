// The Route box view-model: from, to, summed time, the via line and the travel type.
import test from 'node:test';
import assert from 'node:assert/strict';
import { routeView, viaLine, TRAVEL_TYPES } from '../../../ui/select/world-route.js';

const names = new Map([['bw', 'Bluewatch'], ['mp', 'Milepost Four'], ['kp', 'Kingfisher Post']]);
const trip = {
  state: 'planned',
  mode: 'horse',
  legs: [
    { from: 'bw', to: 'mp', minutes: 480, note: 'by the north road' },
    { from: 'mp', to: 'kp', minutes: 480, note: null },
  ],
};

test('route: from, to, time for all legs, via line and the travel type', () => {
  const route = routeView(trip, names);
  assert.equal(route.from, 'Bluewatch');
  assert.equal(route.to, 'Kingfisher Post');
  assert.equal(route.fromId, 'bw');
  assert.equal(route.toId, 'kp');
  assert.equal(route.time, '2 days · night on the road');
  assert.equal(route.via, 'by the north road, via Milepost Four');
  assert.equal(route.travel, 'Horse');
});

test('travel type falls back to On foot when the trip mode is not one of the types', () => {
  assert.equal(routeView({ ...trip, mode: 'swim' }, names).travel, 'On foot');
  assert.deepEqual(TRAVEL_TYPES, ['On foot', 'Horse', 'Cart', 'Boat']);
});

test('no legs gives no route; a one-leg trip has no via line', () => {
  assert.equal(routeView({ legs: [] }, names), null);
  assert.equal(routeView(null, names), null);
  assert.equal(viaLine({ legs: [trip.legs[0]] }, names), 'by the north road');
  assert.equal(viaLine({ legs: [{ from: 'x', to: 'y', minutes: 0 }] }, names), '');
});
