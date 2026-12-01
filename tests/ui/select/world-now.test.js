// Here and now lines: given lines win; otherwise the conditions here read as words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nowLines } from '../../../ui/select/world-now.js';

test('given lines are kept and blank ones dropped', () => {
  assert.deepEqual(nowLines(null, [{ head: 'Roads', text: 'muddy' }, { head: '', text: 'x' }]), [{ head: 'Roads', text: 'muddy' }]);
});

test('conditions read as lines: dashes and underscores become spaces, the meaning is the text', () => {
  const lines = nowLines({ place: 'Highmark', rows: [{ key: 'tolls-raised@Highmark', name: 'tolls-raised', means: 'roads cost more' }, { name: 'bad_harvest' }] });
  assert.deepEqual(lines, [{ head: 'tolls raised', text: 'roads cost more' }, { head: 'bad harvest', text: '' }]);
  assert.deepEqual(nowLines(undefined), []);
});
