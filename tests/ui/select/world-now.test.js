// Here and now lines: the conditions in force where you are read as words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nowLines } from '../../../ui/select/world-now.js';

test('conditions read as lines: dashes and underscores become spaces, the meaning is the text, a nameless row is dropped', () => {
  const lines = nowLines({ place: 'Highmark', rows: [{ key: 'tolls-raised@Highmark', name: 'tolls-raised', means: 'roads cost more' }, { name: 'bad_harvest' }, { name: '' }] });
  assert.deepEqual(lines, [{ head: 'tolls raised', text: 'roads cost more' }, { head: 'bad harvest', text: '' }]);
  assert.deepEqual(nowLines(undefined), []);
});
