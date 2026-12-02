// Map double-tap test: two taps close in time and place are a double tap; a slow or far second tap is not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isDoubleTap } from '../../../../ui/tabs/world/map-tap.js';

const tap = (t, x = 50, y = 50) => ({ t, x, y });

test('two close taps in time and place are a double tap', () => {
  assert.equal(isDoubleTap(tap(1000), tap(1200, 55, 60)), true);
  assert.equal(isDoubleTap(tap(1000), tap(1300)), true, 'exactly at the time limit');
});

test('a slow second tap, a far one, or no first tap is not', () => {
  assert.equal(isDoubleTap(tap(1000), tap(1301)), false);
  assert.equal(isDoubleTap(tap(1000), tap(1100, 50, 81)), false);
  assert.equal(isDoubleTap(null, tap(1100)), false);
  assert.equal(isDoubleTap(tap(1000), null), false);
  assert.equal(isDoubleTap(tap(1000), tap(900)), false, 'a tap out of order is not a double tap');
});

test('the time and distance limits can be set', () => {
  assert.equal(isDoubleTap(tap(0), tap(500), { ms: 600 }), true);
  assert.equal(isDoubleTap(tap(0), tap(10, 50, 60), { px: 5 }), false);
});
