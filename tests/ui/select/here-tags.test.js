// Condition tags keep their stored order; blank ones drop out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { conditionTags } from '../../../ui/select/here-tags.js';

test('tags keep the stored order and blank labels drop out', () => {
  const tags = conditionTags([{ id: 's', label: ' winded ', tone: 'amber' }, { label: ' ', tone: 'red' }, { label: 'cracked rib', tone: 'red' }]);
  assert.deepEqual(tags, [{ id: 's', label: 'winded', tone: 'amber' }, { id: 'cracked rib', label: 'cracked rib', tone: 'red' }]);
});

test('no list gives none', () => {
  assert.deepEqual(conditionTags(undefined), []);
});
