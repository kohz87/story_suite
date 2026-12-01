import test from 'node:test';
import assert from 'node:assert/strict';
import { timeWords } from '../../../../ui/tabs/world/trip.js';

test('timeWords: hours and minutes inside a travel day', () => {
  assert.equal(timeWords(30), '30 minutes');
  assert.equal(timeWords(60), '1 hour');
  assert.equal(timeWords(72), '1 hour 12 minutes');
  assert.equal(timeWords(8 * 60), '8 hours');
  assert.equal(timeWords(0), '0 minutes');
  assert.equal(timeWords(undefined), '0 minutes');
});

test('timeWords: 8-hour travel days, no half-day rounding, nights on the road', () => {
  assert.equal(timeWords(8 * 60 + 1), '1 day · night on the road');
  assert.equal(timeWords(16 * 60), '2 days · night on the road');
  assert.equal(timeWords(20 * 60), '2 days and 4 hours · 2 nights on the road');
  assert.equal(timeWords(24 * 60), '3 days · 2 nights on the road');
});
