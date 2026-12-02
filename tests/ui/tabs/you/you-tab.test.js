import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { youTab } from '../../../../ui/tabs/you/you-tab.js';
import { selectYou } from '../../../../ui/select/you.js';

test('the You tab draws the condition, then the Skills heading and the meters in order learned', () => {
  installFakeDom();
  const vm = selectYou({
    sentence: 'Tired.',
    condition: { tags: [{ kind: 'strain', text: 'straining' }] },
    skills: [
      { id: 'sk_1aaaaaaa', name: 'Archery', rankName: 'Expert', rankWord: 'expert', description: 'bow', cost: 'free', progress: 62, next: 100 },
      { id: 'sk_2aaaaaaa', name: 'Tracking', rankName: 'Adept', rankWord: 'skilled', description: 'spoor', cost: 'free', progress: 80, next: 100 },
    ],
  });
  const el = youTab(vm, {});
  assert.equal(el.dataset.tab, 'you');
  assert.deepEqual(el.children.map(child => child.className), ['you-cond', 'you-sh', 'you-skills']);
  assert.deepEqual(el.querySelectorAll('.you-skill').map(skill => skill.querySelector('b').textContent), ['Archery', 'Tracking']);
  assert.equal(el.querySelector('.you-sh .you-sct').textContent, 'Skills');
});

test('one Edit opens the Skills sheet; a reader with no skills is told how to add one', () => {
  installFakeDom();
  let opened = 0;
  const el = youTab(selectYou({}), { onEdit: () => { opened += 1; } });
  assert.equal(el.querySelector('.you-skills'), null);
  assert.match(el.querySelectorAll('.you-note').at(-1).textContent, /No skills yet/);
  el.querySelector('.you-edit').click();
  assert.equal(opened, 1);
});

test('no equipment is drawn on the You tab', () => {
  installFakeDom();
  const el = youTab(selectYou({ skills: [] }), {});
  assert.equal(el.querySelector('.bag-row'), null);
});

test('the fixture answers draw the You tab with six skills and the tags in order', async () => {
  installFakeDom();
  const { youAnswers } = await import('../../../../ui/fixtures/you-tab.js');
  const el = youTab(selectYou(youAnswers()), {});
  assert.equal(el.querySelectorAll('.you-skill').length, 6);
  assert.deepEqual(el.querySelectorAll('.you-tag').map(tag => tag.textContent), ['tired', 'left boot soaked']);
});

test('no skills: a short note names Edit when there is one, and there is no New character button', () => {
  installFakeDom();
  const vm = selectYou({ skills: [] });
  const note = el => el.querySelectorAll('.you-note').at(-1).textContent;
  assert.equal(note(youTab(vm, { onEdit: () => {} })), 'No skills yet. Add one with Edit, or the story will teach you.');
  assert.equal(note(youTab(vm, {})), 'No skills yet. The story will teach you.');
  assert.equal(youTab(vm, { onEdit: () => {} }).querySelector('.you-new'), null);
  assert.equal(youTab(vm, { onEdit: () => {} }).querySelector('.you-newchar'), null);
});
