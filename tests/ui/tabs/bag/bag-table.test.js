import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { bagTable } from '../../../../ui/tabs/bag/bag-table.js';
import { bagView } from '../../../../ui/select/bag-groups.js';
import { makeCtx } from './helpers.js';

const bagRow = (stack, name, qty = 1, desc = '') => ({ stack, name, qty, desc });
const sample = {
  carried: [
    { type: 'container', row: bagRow('pack', 'Pack'), groups: [
      { type: 'container', row: bagRow('food', 'Food sack'), groups: [{ type: 'kind', kind: 'consumable', rows: [bagRow('oat', 'Oatcake rations', 4, 'days')] }] },
    ] },
    { type: 'kind', kind: 'supply', rows: [bagRow('wire', 'Snare wire', 3, 'trapper kit')] },
  ],
  equipment: [
    { id: 'you', name: 'You', items: [bagRow('cloak', 'Wool cloak', 1, 'body')] },
    { id: 'npc_sai', name: 'Sai', keepsakes: [{ name: 'Bracer', description: 'left arm' }] },
  ],
  left: [{ place: 'Stray Oar', items: [bagRow('blanket', 'Wool blanket', 2, 'rented room')] }],
};

test('the table has a header of Item, Qty and Description, then the folding categories in order', () => {
  installFakeDom();
  const el = bagTable(bagView(sample), makeCtx());
  assert.equal(el.dataset.tab, 'bag');
  assert.deepEqual(el.querySelectorAll('.bag-head span').map(cell => cell.textContent), ['Item', 'Qty', 'Weight', 'Description']);
  const tops = el.querySelectorAll('details.bag-l1').map(fold => fold.querySelector('.su-fold-title').textContent);
  assert.deepEqual(tops, ['Carried', 'Equipment', 'Left at Stray Oar']);
});

test('up to three levels: Carried, the container, then what is inside it', () => {
  installFakeDom();
  const el = bagTable(bagView(sample), makeCtx());
  // Carried: Pack and the Supplies kind; Equipment: You and Sai. The Food sack is a third level; its Use items are rows of that fold.
  assert.equal(el.querySelectorAll('.bag-l2').length, 4);
  assert.equal(el.querySelectorAll('.bag-l3').length, 1);
  const food = el.querySelector('.bag-l3');
  assert.equal(food.querySelector('.su-fold-title').textContent, 'Food sack');
  assert.deepEqual(food.querySelectorAll('.bag-name').map(cell => cell.textContent), ['Food sack', 'Oatcake rations']);
  assert.equal(food.querySelector('.bag-row[data-stack="oat"] .bag-desc').textContent, 'days');
});

test('Equipment shows You first, then each person with keepsakes', () => {
  installFakeDom();
  const el = bagTable(bagView(sample), makeCtx());
  const equipment = el.querySelectorAll('details.bag-l1')[1];
  assert.deepEqual(equipment.querySelectorAll('.bag-l2').map(fold => fold.querySelector('.su-fold-title').textContent), ['You', 'Sai']);
  assert.equal(equipment.querySelector('.bag-keep .bag-desc').textContent, 'left arm');
});

test('a category with nothing in it is left out, including an empty You', () => {
  installFakeDom();
  const el = bagTable(bagView({ carried: [], equipment: [{ id: 'you', name: 'You', items: [] }], left: [] }), makeCtx());
  assert.equal(el.querySelectorAll('details').length, 0);
  assert.equal(el.querySelectorAll('.bag-head').length, 1);
});

test('tapping a row opens its details with the item stack; a row has no Edit or Drop (H26)', () => {
  installFakeDom();
  const ctx = makeCtx();
  const opened = [];
  const el = bagTable(bagView(sample), { ...ctx, onOpen: row => opened.push(row.stack) });
  el.querySelector('.bag-row[data-stack="wire"] .bag-open').click();
  assert.deepEqual(opened, ['wire']);
  assert.equal(el.querySelectorAll('.bag-row button').length, el.querySelectorAll('.bag-row').length, 'one button a row: its name');
});

test('the fixture answer draws the whole table: Carried, Equipment and the place', async () => {
  installFakeDom();
  const { bagGroupsAnswer } = await import('../../../../ui/fixtures/bag-groups.js');
  const el = bagTable(bagView(bagGroupsAnswer()), makeCtx());
  assert.deepEqual(el.querySelectorAll('details.bag-l1').map(fold => fold.querySelector('.su-fold-count').textContent), ['4', '3', '1']);
  assert.equal(el.querySelectorAll('.bag-keep').length, 1);
});

test('the Edit button shows only when the Bag can be edited, and asks for the window', () => {
  installFakeDom();
  assert.equal(bagTable(bagView(sample), makeCtx()).querySelector('.bag-edit-btn'), null);
  let asked = 0;
  const el = bagTable(bagView(sample), { ...makeCtx(), onBagEdit: () => { asked += 1; } });
  const button = el.querySelector('.bag-edit-btn');
  assert.equal(button.textContent, 'Edit');
  button.click();
  assert.equal(asked, 1);
});

test('a category path shows as folds under its names, and a deeper level counts in its parent', () => {
  installFakeDom();
  const deeper = { type: 'path', name: 'Snares', key: 'Camp kit/Snares', rows: [bagRow('wire', 'Snare wire')], groups: [] };
  const vm = bagView({ carried: [{ type: 'path', name: 'Camp kit', key: 'Camp kit', rows: [bagRow('tent', 'Tent')], groups: [deeper] }], equipment: [], left: [] });
  assert.equal(vm.carried.groups[0].title, 'Camp kit');
  assert.equal(vm.carried.groups[0].count, 2);
  assert.equal(vm.carried.groups[0].groups[0].title, 'Snares');
});
