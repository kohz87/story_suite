import test from 'node:test';
import assert from 'node:assert/strict';
import { selectYou } from '../../../ui/select/you.js';
import { checkShape } from '../../../ui/contract/shapes.js';
import { YOU_SHAPE } from '../../../ui/contract/you.js';
import { youAnswers } from '../../../ui/fixtures/you-tab.js';

test('selectYou joins the reader, the condition and the skill meters', () => {
  const vm = selectYou({
    reader: { name: 'Rav' },
    sentence: 'Tired from the yard test.',
    condition: { tags: [{ kind: 'strain', text: 'straining' }] },
    skills: [{ id: 'sk_aaaaaaaa', name: 'Archery', rankName: 'Adept', rankWord: 'skilled', description: '', cost: 'free', progress: 35, next: 100 }],
  });
  assert.equal(vm.name, 'Rav');
  assert.equal(vm.condition.sentence, 'Tired from the yard test.');
  assert.deepEqual(vm.condition.tags.map(tag => tag.tone), ['amber']);
  assert.deepEqual(vm.skills.map(skill => [skill.name, skill.label]), [['Archery', '35 / 100']]);
});

test('with Skills off there are no meters and no tags, and no reader name', () => {
  const vm = selectYou({});
  assert.deepEqual(vm, { skillsOn: false, name: '', condition: { sentence: '', tags: [] }, skills: [] });
});

test('the view-model matches YOU_SHAPE for the fixture answers, and for Skills off', () => {
  assert.deepEqual(checkShape(selectYou(youAnswers()), YOU_SHAPE), []);
  assert.deepEqual(checkShape(selectYou({}), YOU_SHAPE), []);
});
