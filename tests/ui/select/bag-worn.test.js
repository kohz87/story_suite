// The clothes the story says you wear as a row of your Equipment in the Bag's tree (ui/select/bag-worn.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagTabTree } from '../../../ui/select/bag-tree-view.js';
import { withWorn } from '../../../ui/select/bag-worn.js';
import { mockModel } from '../../modules/inventory/bag-text.helpers.js';

const tree = () => bagTabTree(mockModel(), { reader: 'Rav' });

test('it is the first row of your Equipment and nobody else\'s; the tree it was given stays as it was', () => {
  const before = tree();
  const copy = structuredClone(before);
  const after = withWorn(before, 'a patched wool coat', { reader: 'Rav' });
  assert.deepEqual(before, copy);
  const [mine, ...others] = after;
  assert.deepEqual([mine.subs[0].title, mine.subs[0].rows[0].name, mine.subs[0].rows[0].desc, mine.subs[0].rows[0].stack], ['Equipment', 'A patched wool coat', 'worn', undefined]);
  assert.deepEqual([mine.count, mine.subs[0].count, mine.subs.length], [copy[0].count + 1, copy[0].subs[0].count + 1, copy[0].subs.length]);
  assert.deepEqual(others, copy.slice(1));
});

test('nothing is added for no words, or when an equipped item already has that name', () => {
  const before = tree();
  for (const words of ['', '  ', null, undefined, before[0].subs[0].rows[0].name.toUpperCase(), `a ${before[0].subs[0].rows[0].name}`]) assert.equal(withWorn(before, words, { reader: 'Rav' }), before);
  assert.equal(withWorn(null, 'rags'), null);
});

test('with an empty Bag your group and its Equipment are made', () => {
  const [mine, ...rest] = withWorn([], 'filthy rags', { reader: 'Rav' });
  assert.deepEqual([mine.title, mine.count, mine.subs[0].title, mine.subs[0].rows.map(row => row.name), rest], ['Rav', 1, 'Equipment', ['Filthy rags'], []]);
});
