import test from 'node:test';
import assert from 'node:assert/strict';
import { bagView } from '../../../ui/select/bag-groups.js';
import { checkShape } from '../../../ui/contract/shapes.js';
import { BAG_GROUPS_SHAPE } from '../../../ui/contract/bag-groups.js';
import { bagGroupsAnswer } from '../../../ui/fixtures/bag-groups.js';

const bagRow = (stack, name, qty = 1, desc = '') => ({ stack, name, qty, desc });

// A pack (container) holding food (a nested container) and a loose tool, plus a loose supply and a worn cloak.
const sample = {
  carried: [
    { type: 'container', row: bagRow('pack', 'Pack', 1, 'a trapper pack'), groups: [
      { type: 'container', row: bagRow('food', 'Food sack'), groups: [{ type: 'kind', kind: 'consumable', rows: [bagRow('oat', 'Oatcake rations', 4, 'days')] }] },
      { type: 'kind', kind: 'equipment', rows: [bagRow('knife', 'Skinning knife', 1, 'new')] },
    ] },
    { type: 'kind', kind: 'supply', rows: [bagRow('wire', 'Snare wire', 3)] },
  ],
  equipment: [
    { id: 'you', name: 'You', items: [bagRow('cloak', 'Wool cloak', 1, 'body')] },
    { id: 'npc_sai', name: 'Sai', keepsakes: [{ name: 'Bracer', description: 'left arm' }] },
  ],
  left: [{ place: 'Stray Oar', items: [bagRow('blanket', 'Wool blanket', 2, 'rented room')] }],
};

test('Carried holds the containers (with what is inside, nested) and the loose items by kind', () => {
  const view = bagView(sample);
  assert.equal(view.carried.title, 'Carried');
  assert.equal(view.carried.count, 3);
  const [pack, supply] = view.carried.groups;
  assert.equal(pack.type, 'box');
  assert.equal(pack.title, 'Pack');
  assert.equal(pack.count, 2);
  assert.deepEqual(pack.line, { stack: 'pack', name: 'Pack', qty: 1, desc: 'a trapper pack', isNew: false });
  // the container's own items are rows (no kind folds); only the container inside it folds again
  assert.deepEqual(pack.rows.map(row => row.name), ['Skinning knife']);
  assert.equal(pack.groups[0].title, 'Food sack');
  assert.deepEqual(pack.groups[0].rows.map(row => row.name), ['Oatcake rations']);
  assert.equal(pack.groups[0].groups.length, 0);
  assert.equal(supply.title, 'Supplies');
  assert.equal(supply.count, 1);
});

test('Equipment: You with worn rows, then each person with keepsakes', () => {
  const view = bagView(sample);
  assert.equal(view.equipment.count, 2);
  assert.deepEqual(view.equipment.groups.map(group => [group.type, group.key, group.count]), [['worn', 'you', 1], ['people', 'p-npc_sai', 1]]);
  assert.deepEqual(view.equipment.groups[1].keepsakes, [{ name: 'Bracer', description: 'left arm' }]);
  assert.equal(view.equipment.groups[1].person, 'npc_sai');
});

test('Left at a place: one group per place, titled with the place', () => {
  const view = bagView(sample);
  assert.equal(view.left.length, 1);
  assert.deepEqual([view.left[0].type, view.left[0].title, view.left[0].count], ['place', 'Left at Stray Oar', 1]);
  assert.equal(view.left[0].rows[0].qty, 2);
});

test('a stack the head reply changed is marked new', () => {
  const view = bagView(sample, { newStacks: ['oat', 'nope'] });
  assert.equal(view.carried.groups[0].groups[0].rows[0].isNew, true);
  assert.equal(view.carried.groups[0].rows[0].isNew, false);
  assert.equal(bagView(sample).carried.groups[0].rows[0].isNew, false);
});

test('missing answers give empty groups, and rows keep a number quantity', () => {
  assert.deepEqual(bagView(null), { carried: { title: 'Carried', count: 0, groups: [] }, equipment: { title: 'Equipment', count: 0, groups: [] }, left: [] });
  const odd = bagView({ carried: [{ type: 'kind', kind: 'goods', rows: [{ stack: 's', name: 'Rope', qty: 'many' }] }] });
  assert.deepEqual(odd.carried.groups[0].rows, [{ stack: 's', name: 'Rope', qty: 1, desc: '', isNew: false }]);
});

test('the view-model matches BAG_GROUPS_SHAPE for the fixture answer and for no answer', () => {
  assert.deepEqual(checkShape(bagView(bagGroupsAnswer()), BAG_GROUPS_SHAPE), []);
  assert.deepEqual(checkShape(bagView(null), BAG_GROUPS_SHAPE), []);
});
