import test from 'node:test';
import assert from 'node:assert/strict';
import { conditionBlock } from '../../../ui/select/you-condition.js';

test('tags come wounds, Strain, other states, gear, each with its colour', () => {
  const view = { tags: [{ kind: 'gear', text: 'boots torn' }, { kind: 'other', text: 'cold' }, { kind: 'strain', text: 'straining' }, { kind: 'wounds', text: 'hurt' }] };
  const block = conditionBlock(view, '  Tired from the yard test.  ');
  assert.equal(block.sentence, 'Tired from the yard test.');
  assert.deepEqual(block.tags.map(tag => [tag.kind, tag.tone]), [['wounds', 'red'], ['strain', 'amber'], ['other', 'blue'], ['gear', 'grey']]);
});

test('a tag of an unknown kind or with no text is left out; a null view gives no tags', () => {
  const block = conditionBlock({ tags: [{ kind: 'mood', text: 'glum' }, { kind: 'other', text: '  ' }, null, { kind: 'other', text: 'wet' }] });
  assert.deepEqual(block.tags, [{ kind: 'other', text: 'wet', tone: 'blue' }]);
  assert.deepEqual(conditionBlock(null), { sentence: '', tags: [] });
});

test('a sentence that is not text reads as empty', () => {
  assert.equal(conditionBlock({ tags: [] }, 42).sentence, '');
});
