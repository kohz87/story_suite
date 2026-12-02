import test from 'node:test';
import assert from 'node:assert/strict';
import { freeWords } from '../../../ui/select/you-words.js';
import { selectYou } from '../../../ui/select/you.js';

test('the lead words come off the sentence and the rest is cut into other states', () => {
  assert.deepEqual(freeWords({ condition: 'scratched; left boot soaked, cold hands' }, ['scratched']), { other: ['left boot soaked', 'cold hands'], gear: [] });
  assert.deepEqual(freeWords({ condition: 'tired' }, ['tired']), { other: [], gear: [] });
  assert.deepEqual(freeWords(null), { other: [], gear: [] });
});

test('the tags the story gave win: blue are other states, grey are gear', () => {
  const you = { condition: 'x', tags: [{ tone: 'blue', text: 'dazzled' }, { tone: 'grey', text: 'cracked shield' }, { tone: 'red', text: 'ignored' }] };
  assert.deepEqual(freeWords(you), { other: ['dazzled'], gear: ['cracked shield'] });
});

test('with Skills off the other states and gear still show as tags', () => {
  const vm = selectYou({ condition: null, sentence: 'left boot soaked', words: { other: ['left boot soaked'], gear: ['torn cloak'] } });
  assert.equal(vm.skillsOn, false);
  assert.deepEqual(vm.condition.tags.map(tag => [tag.kind, tag.text]), [['other', 'left boot soaked'], ['gear', 'torn cloak']]);
});
