// Condition tags are sorted wounds first, then Strain, other states and gear, so the "+N" hides the least.
import test from 'node:test';
import assert from 'node:assert/strict';
import { conditionTags, TONE_ORDER } from '../../../ui/select/here-tags.js';

test('tags sort by tone: red wounds, amber Strain, blue other, grey gear', () => {
  const tags = conditionTags([
    { id: 'g', label: 'a sword', tone: 'grey' },
    { id: 'o', label: 'tired', tone: 'blue' },
    { id: 'w', label: 'cracked rib', tone: 'red' },
    { id: 's', label: 'winded', tone: 'amber' },
  ]);
  assert.deepEqual(tags.map(t => t.id), ['w', 's', 'o', 'g']);
  assert.deepEqual(Object.keys(TONE_ORDER), ['red', 'amber', 'blue', 'grey']);
});

test('the stored order holds inside a tone, unknown tones sort last, and blank labels drop out', () => {
  const tags = conditionTags([{ label: 'z', tone: 'mystery' }, { label: 'fresh', tone: 'red' }, { label: ' ', tone: 'red' }, { label: 'cut', tone: 'red' }]);
  assert.deepEqual(tags.map(t => t.label), ['fresh', 'cut', 'z']);
});

test('missing ids take the label, and no list gives none', () => {
  assert.equal(conditionTags([{ label: 'fresh', tone: 'red' }])[0].id, 'fresh');
  assert.deepEqual(conditionTags(undefined), []);
});
