import test from 'node:test';
import assert from 'node:assert/strict';
import { selectYou } from '../../../ui/select/you.js';
import { checkShape } from '../../../ui/contract/shapes.js';
import { YOU_SHAPE } from '../../../ui/contract/you.js';
import { youAnswers } from '../../../ui/fixtures/you-tab.js';

test('selectYou joins the reader and the skill meters', () => {
  const vm = selectYou({
    reader: { name: 'Rav' },
    condition: { tags: [] },
    skills: [{ id: 'sk_aaaaaaaa', name: 'Archery', rankName: 'Adept', rankWord: 'skilled', description: '', cost: 'free', progress: 35, next: 100 }],
  });
  assert.equal(vm.name, 'Rav');
  assert.equal(vm.skillsOn, true);
  assert.deepEqual(vm.skills.map(skill => [skill.name, skill.label]), [['Archery', '35 / 100']]);
});

test('with Skills off there are no meters and no reader name', () => {
  const vm = selectYou({});
  assert.deepEqual(vm, { skillsOn: false, name: '', skills: [] });
});

test('the view-model matches YOU_SHAPE for the fixture answers, and for Skills off', () => {
  assert.deepEqual(checkShape(selectYou(youAnswers()), YOU_SHAPE), []);
  assert.deepEqual(checkShape(selectYou({}), YOU_SHAPE), []);
});
