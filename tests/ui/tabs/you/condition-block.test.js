import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { conditionSection } from '../../../../ui/tabs/you/condition-block.js';

test('the sentence comes first, then the tags with their tone classes', () => {
  installFakeDom();
  const el = conditionSection({ sentence: 'Tired from the yard test.', tags: [{ kind: 'wounds', text: 'hurt', tone: 'red' }, { kind: 'gear', text: 'boot torn', tone: 'grey' }] });
  assert.equal(el.dataset.part, 'condition');
  assert.equal(el.querySelector('.you-sent').textContent, 'Tired from the yard test.');
  const tags = el.querySelectorAll('.you-tag');
  assert.deepEqual(tags.map(tag => tag.textContent), ['hurt', 'boot torn']);
  assert.equal(tags[0].classList.contains('tone-red'), true);
  assert.equal(tags[1].classList.contains('tone-grey'), true);
});

test('with nothing to say the block says so, and draws no tags', () => {
  installFakeDom();
  const el = conditionSection({ sentence: '', tags: [] });
  assert.equal(el.querySelector('.you-note').textContent, 'Nothing to report.');
  assert.equal(el.querySelector('.you-tags'), null);
});
