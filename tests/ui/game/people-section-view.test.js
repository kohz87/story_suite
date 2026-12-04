import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { tagOf } from '../../../ui/game/people/people-tag.js';
import { peopleSection } from '../../../ui/game/people/people-section-view.js';
import { sortSelect } from '../../../ui/game/people/people-sort-select.js';

test('the tag says here, with you, or the last place; a dead person is greyed and tagged Dead', () => {
  assert.deepEqual(tagOf({ state: 'with-you' }), { tone: 'great', words: 'With you', dead: false });
  assert.deepEqual(tagOf({ state: 'here' }), { tone: 'good', words: 'Here', dead: false });
  assert.deepEqual(tagOf({ state: 'away', lastPlace: 'the docks' }), { tone: 'soft', words: 'the docks', dead: false });
  assert.equal(tagOf({ state: 'elsewhere', where: 'the mill' }).words, 'the mill');
  assert.equal(tagOf({ state: 'elsewhere' }).words, 'Elsewhere');
  assert.deepEqual(tagOf({ state: 'dead' }), { tone: 'soft', words: 'Dead', dead: true });
});

test('a section is a folding box with its title and count over a grid of cards', () => {
  installFakeDom();
  const card = () => {
    const el = document.createElement('button');
    el.className = 'pc';
    return el;
  };
  const open = peopleSection({ key: 'elsewhere', title: 'Met elsewhere', count: 2, cards: [card(), card()] });
  assert.equal(open.querySelector('.su-fold-title').textContent, 'Met elsewhere');
  assert.equal(open.querySelector('.su-fold-count').textContent, '2');
  assert.equal(open.dataset.fold, 'people-elsewhere');
  assert.ok(open.hasAttribute('open'));
  assert.equal(open.querySelectorAll('[role="listitem"]').length, 2);
  assert.equal(open.querySelector('[data-section="elsewhere"]').getAttribute('role'), 'list');
  const folded = peopleSection({ key: 'dead', title: 'Dead', count: 1, cards: [card()], open: false });
  assert.equal(folded.hasAttribute('open'), false);
});

test('the sort select lists the three sorts and shows the current one; a change reports the key', () => {
  installFakeDom();
  let chosen = null;
  const select = sortSelect({ value: 'closeness', onChange: key => { chosen = key; } });
  assert.deepEqual([...select.querySelectorAll('option')].map(o => o.textContent), ['Last seen', 'Name', 'Closeness']);
  assert.equal(select.value, 'closeness');
  assert.equal(sortSelect({ value: 'nonsense' }).value, 'last-seen');
  select.value = 'name';
  select.dispatchEvent({ type: 'change' });
  assert.equal(chosen, 'name');
});
