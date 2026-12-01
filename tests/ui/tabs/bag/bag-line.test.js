import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { bagLine } from '../../../../ui/tabs/bag/bag-line.js';
import { keepsakeLine } from '../../../../ui/tabs/bag/keepsake-line.js';

test('an item row shows name, quantity and description, with Edit and Drop', () => {
  installFakeDom();
  const actions = [];
  const el = bagLine({ stack: 'oat', name: 'Oatcake rations', qty: 4, desc: 'days' }, { onEdit: stack => actions.push(['edit', stack]), onDrop: stack => actions.push(['drop', stack]) });
  assert.equal(el.dataset.stack, 'oat');
  assert.equal(el.querySelector('.bag-name').textContent, 'Oatcake rations');
  assert.equal(el.querySelector('.bag-qty').textContent, '4');
  assert.equal(el.querySelector('.bag-desc').textContent, 'days');
  el.querySelector('.bag-edit').click();
  el.querySelector('.bag-drop').click();
  assert.deepEqual(actions, [['edit', 'oat'], ['drop', 'oat']]);
});

test('a stack the head reply changed carries the new edge', () => {
  installFakeDom();
  const el = bagLine({ stack: 'oat', name: 'Oats', qty: 1, desc: '', isNew: true }, {});
  assert.equal(el.classList.contains('bag-new'), true);
  assert.equal(bagLine({ stack: 'x', name: 'X', qty: 1, desc: '', isNew: false }, {}).classList.contains('bag-new'), false);
});

test('an item with no description keeps the cell, empty', () => {
  installFakeDom();
  const el = bagLine({ stack: 'w', name: 'Wire', qty: 3, desc: '' }, {});
  assert.equal(el.querySelector('.bag-desc').textContent, '');
});

test('a keepsake row has no quantity and one action, Take back, for its person', () => {
  installFakeDom();
  const taken = [];
  const el = keepsakeLine({ name: 'Bracer', description: 'left arm' }, 'npc_sai', { onTakeBack: (person, name) => taken.push([person, name]) });
  assert.equal(el.dataset.person, 'npc_sai');
  assert.equal(el.querySelector('.bag-desc').textContent, 'left arm');
  assert.equal(el.querySelectorAll('.bag-acts button').length, 1);
  el.querySelector('.bag-take').click();
  assert.deepEqual(taken, [['npc_sai', 'Bracer']]);
});

test('a row with no sheet item (canEdit false) has Drop but no Edit', () => {
  installFakeDom();
  const el = bagLine({ stack: 'oar', name: 'Wool blanket', qty: 2, desc: '' }, { canEdit: stack => stack !== 'oar' });
  assert.equal(el.querySelector('.bag-edit'), null);
  assert.ok(el.querySelector('.bag-drop'));
  assert.ok(bagLine({ stack: 'rope', name: 'Rope', qty: 1, desc: '' }, { canEdit: stack => stack !== 'oar' }).querySelector('.bag-edit'));
});
