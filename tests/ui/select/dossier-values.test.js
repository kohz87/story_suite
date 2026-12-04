import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryValue } from '../../../ui/select/dossier-values.js';

test('the stored moves read as signed meters, in the order stored', () => {
  assert.equal(memoryValue([{ meter: 'trust', amount: 2 }, { meter: 'affection', amount: -1 }]), 'Trust +2 · Affection -1');
});

test('a reader\'s own meter takes its label', () => {
  assert.equal(memoryValue([{ meter: 'hunger', amount: 3 }], { hunger: 'Belly' }), 'Belly +3');
});

test('no moves, a zero move or a broken row give no value', () => {
  for (const moves of [undefined, [], [{ meter: 'trust', amount: 0 }], [{ amount: 2 }], 'x']) assert.equal(memoryValue(moves), '');
});
