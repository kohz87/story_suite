// H16: the You tab has no Condition section. The card above always shows the condition, so the tab starts with Skills (or the empty note).
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { youTab } from '../../../../ui/tabs/you/you-tab.js';
import { selectYou } from '../../../../ui/select/you.js';

const SKILL = { id: 'sk_1aaaaaaa', name: 'Archery', rankName: 'Expert', rankWord: 'expert', description: 'bow', cost: 'free', progress: 62, next: 100 };
const WITH_CONDITION = {
  sentence: 'Tired from the yard test.',
  condition: { tags: [{ kind: 'strain', text: 'straining' }, { kind: 'wounds', text: 'hurt' }, { kind: 'gear', text: 'boot torn' }] },
  words: { other: ['wet'], gear: ['boot torn'] },
};

test('with skills, the You tab starts with the Skills heading and draws no Condition section', () => {
  installFakeDom();
  const el = youTab(selectYou({ ...WITH_CONDITION, skills: [SKILL] }), {});
  assert.equal(el.children[0].className, 'you-sh');
  assert.equal(el.children[0].querySelector('.you-sct').textContent, 'Skills');
  assert.equal(el.querySelector('.you-cond'), null);
  assert.equal(el.querySelector('[data-part="condition"]'), null);
  assert.equal(el.querySelector('.you-tags'), null);
});

test('the condition sentence and its tags never appear in the You tab, even when the view-model carries them', () => {
  installFakeDom();
  const el = youTab(selectYou({ ...WITH_CONDITION, skills: [SKILL] }), {});
  assert.equal(el.textContent.includes('Tired from the yard test.'), false);
  assert.equal(el.textContent.includes('Condition'), false);
  assert.equal(el.querySelector('.you-tag'), null);
});

test('with no skills the tab is the Skills heading and the empty note, and still no Condition', () => {
  installFakeDom();
  const el = youTab(selectYou({ ...WITH_CONDITION, skills: [] }), { onEdit: () => {} });
  assert.deepEqual(el.children.map(child => child.className), ['you-sh', 'you-note']);
  assert.equal(el.children[0].querySelector('.you-sct').textContent, 'Skills');
  assert.match(el.children[1].textContent, /^No skills yet\./);
  assert.equal(el.querySelector('.you-cond'), null);
});

test('with Skills off (no condition answers) the tab still has no Condition section', () => {
  installFakeDom();
  const el = youTab(selectYou({ ...WITH_CONDITION }), {});
  assert.equal(el.children[0].className, 'you-sh');
  assert.equal(el.querySelector('.you-cond'), null);
  assert.equal(el.textContent.includes('Tired from the yard test.'), false);
});
