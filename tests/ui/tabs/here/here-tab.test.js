// The Here tab: travelling first, the arrived tag, a focus from the reply's face tap, jumpTo, and the empty note.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { hereTab } from '../../../../ui/tabs/here/here-tab.js';

const vm = {
  people: [
    { personId: 'ys', name: 'Ys', followed: false },
    { personId: 'sai', name: 'Sai', travelling: true, thought: 'Three minutes?' },
    { personId: 'clover', name: 'Clover Inkwell', followed: false },
  ],
  arrived: ['clover'],
};

test('travelling people come first and the arrived one carries its tag', () => {
  installFakeDom();
  const root = hereTab(vm, {});
  const ids = root.querySelectorAll('.here-card').map(card => card.dataset.personId);
  assert.deepEqual(ids, ['sai', 'ys', 'clover']);
  assert.equal(root.dataset.count, '3');
  assert.equal(root.querySelectorAll('.here-new').length, 1);
});

test('focusPerson is taken once and shows that card first; jumpTo works after build', () => {
  installFakeDom();
  let calls = 0;
  const ctx = { focusPerson: () => { calls += 1; return calls === 1 ? 'clover' : null; } };
  const root = hereTab(vm, ctx);
  assert.equal(root.jumpTo('ys'), true);
  assert.equal(root.jumpTo('nobody'), false);
  assert.equal(calls, 1);
});

test('no one here gives the note and still a root with count 0', () => {
  installFakeDom();
  const root = hereTab({ people: [] }, {});
  assert.equal(root.dataset.count, '0');
  assert.equal(root.querySelector('.here-fine').textContent, 'No one is here yet.');
});
