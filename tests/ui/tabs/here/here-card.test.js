// One Here card: travelling edge, just-arrived tag, name and tags over the fade, thought below, and a tap opens the dossier.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { hereCard } from '../../../../ui/tabs/here/here-card.js';

const sai = { personId: 'sai', name: 'Sai', portrait: null, travelling: true, arrived: false, tags: [{ id: 'w', label: 'winded', tone: 'amber' }], thought: 'Three minutes? I needed one.' };

test('a travelling card has the violet edge class and its name and thought', () => {
  installFakeDom();
  const card = hereCard(sai, {});
  assert.equal(card.classList.contains('travel'), true);
  assert.equal(card.dataset.travelling, 'true');
  assert.equal(card.querySelector('.here-ov b').textContent, 'Sai');
  assert.match(card.querySelector('.here-thought').textContent, /Three minutes/);
  assert.equal(card.querySelector('.here-new'), null);
});

test('a just-arrived card carries the tag', () => {
  installFakeDom();
  const card = hereCard({ ...sai, travelling: false, arrived: true, thought: null }, {});
  assert.equal(card.querySelector('.here-new').textContent, 'just arrived');
  assert.equal(card.classList.contains('travel'), false);
  assert.equal(card.querySelector('.here-thought'), null);
});

test('a tap opens the person through openPerson; the fallback is the people tab', () => {
  installFakeDom();
  const opened = [];
  hereCard(sai, { openPerson: id => opened.push(id) }).dispatch('click');
  assert.deepEqual(opened, ['sai']);
  const went = [];
  hereCard(sai, { go: (tab, args) => went.push([tab, args.personId]) }).dispatch('click');
  assert.deepEqual(went, [['people', 'sai']]);
});

test('Enter opens the person too, and a tag\'s +N does not open the dossier', () => {
  installFakeDom();
  const opened = [];
  const card = hereCard({ ...sai, tags: [{ label: 'a', tone: 'red' }, { label: 'b', tone: 'red' }, { label: 'c', tone: 'red' }] }, { openPerson: id => opened.push(id) });
  card.dispatch('keydown', { key: 'Enter' });
  card.querySelector('[data-more]').dispatch('click');
  assert.deepEqual(opened, ['sai']);
});

test('under the thought, what they are doing, starting lower-case; no line without a status', () => {
  installFakeDom();
  const card = hereCard({ ...sai, doing: 'Counting the coins' }, {});
  assert.equal(card.querySelector('.here-doing b').textContent, 'Doing');
  assert.equal(card.querySelector('.here-doing').textContent, 'Doing counting the coins');
  assert.equal(hereCard({ ...sai, doing: null }, {}).querySelector('.here-doing'), null);
});

test('a card with a doing line and no thought is not bare', () => {
  installFakeDom();
  assert.equal(hereCard({ ...sai, thought: null, doing: 'Resting' }, {}).classList.contains('bare'), false);
  assert.equal(hereCard({ ...sai, thought: null }, {}).classList.contains('bare'), true);
});
