// Condition tags on a Here portrait: two shown, "+N" expands in place and does not reach the card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { tagBadges } from '../../../../ui/tabs/here/here-tags.js';

const tags = [
  { id: 'w1', label: 'cracked rib', tone: 'red' },
  { id: 'w2', label: 'bruised', tone: 'red' },
  { id: 's1', label: 'winded', tone: 'amber' },
];

test('two tags show, then a +1 button', () => {
  installFakeDom();
  const box = tagBadges(tags);
  assert.deepEqual(box.querySelectorAll('.here-tag').map(t => t.textContent), ['cracked rib', 'bruised', '+1']);
  assert.equal(box.querySelector('.tone-red').textContent, 'cracked rib');
});

test('a tap on +1 shows every tag and does not reach the card', () => {
  installFakeDom();
  let reached = false;
  const box = tagBadges(tags);
  box.addEventListener('click', () => { reached = true; });
  box.querySelector('[data-more]').dispatch('click');
  assert.equal(box.dataset.expanded, 'true');
  assert.equal(box.querySelectorAll('.here-tag').length, 4);
  assert.equal(reached, false);
});

test('no tags, no box; two tags have no +N', () => {
  installFakeDom();
  assert.equal(tagBadges([]), null);
  assert.equal(tagBadges(tags.slice(0, 2)).querySelector('[data-more]'), null);
});
