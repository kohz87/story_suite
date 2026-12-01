// Nearby places by map distance, not counting you, and the you-are-here place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nearestPlaces, youHere } from '../../../ui/select/world-nearby.js';

const places = [
  { id: 'bw', name: 'Bluewatch', x: 0, y: 0, here: true },
  { id: 'far', name: 'Hornwake', x: 90, y: 0 },
  { id: 'near', name: 'Milepost Four', x: 3, y: 4 },
  { id: 'mid', name: 'Kingfisher Post', x: 10, y: 0 },
  { id: 'nowhere', name: 'Made up', x: null, y: null },
];

test('nearest first by map distance, excluding you and unmapped places', () => {
  assert.deepEqual(nearestPlaces(places, 'bw', 3).map(p => p.id), ['near', 'mid', 'far']);
  assert.equal(nearestPlaces(places, 'bw', 3)[0].dist, 5);
});

test('the limit cuts the list; no origin gives none', () => {
  assert.equal(nearestPlaces(places, 'bw', 1).length, 1);
  assert.deepEqual(nearestPlaces(places, 'missing', 3).map(p => p.id), ['near', 'mid', 'far']);
  assert.deepEqual(nearestPlaces([], 'bw'), []);
});

test('you are here is the place marked here', () => {
  assert.equal(youHere(places).name, 'Bluewatch');
  assert.equal(youHere([{ id: 'a' }]), null);
});
