// The free-form table's merge (H17): the draft against the model becomes one Save's { table, moves }, sent once per definition, or null when
// nothing changed. The plan is read back by the engine's parser, so what the window sends is what the engine accepts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagTableModel } from '../../../../modules/inventory/bag-table-model.js';
import { parseTable } from '../../../../modules/inventory/bag-table-payload.js';
import { parseBagEdit } from '../../../../modules/inventory/bag-edit-payload.js';
import { standardInventory, plainCtx } from '../../../modules/inventory/bag-edit.helpers.js';
import { newTableDraft, setRowDraft, addRowDraft, deleteRowDraft } from '../../../../ui/tabs/bag/be-table-draft.js';
import { setRowFieldDraft, renamePathDraft } from '../../../../ui/tabs/bag/be-table-draft-fields.js';
import { planBagTable } from '../../../../ui/tabs/bag/be-table-plan.js';

// The standard Bag plus a second arrow stack left at the cabin (one definition, two stacks).
function fixture() {
  const inv = standardInventory();
  inv.stacks['s-arrows-left'] = { id: 's-arrows-left', def: 'story/arrows', qty: 4, owner: 'party', equipped: null, note: '', from: '', place: 'the cabin' };
  inv.defs['story/bow'].path = ['Gear', 'Weapons', 'Bows'];
  const model = bagTableModel(inv, { people: [{ id: 'sai', name: 'Sai' }] });
  return { model, draft: newTableDraft(model) };
}

const parsed = plan => {
  parseTable(plainCtx(), plan.table);
  parseBagEdit(plainCtx(), plan);
  return plan;
};

test('a draft with no change plans no Save', () => {
  const { model, draft } = fixture();
  assert.equal(planBagTable(model, draft), null);
});

test('a quantity, a name, a description and a path are sent once per definition, on its first row', () => {
  const { model, draft } = fixture();
  let now = setRowDraft(draft, 's-arrows', { qty: 6 });
  now = setRowFieldDraft(now, 's-arrows', 'name', 'Arrows, ash');
  now = setRowFieldDraft(now, 's-arrows', 'desc', 'Fletched');
  now = setRowFieldDraft(now, 's-arrows-left', 'path', ['Gear', 'Ammunition']);
  const plan = parsed(planBagTable(model, now));
  assert.deepEqual(plan.table.edit, [
    { stack: 's-arrows', qty: 6, name: 'Arrows, ash', desc: 'Fletched', path: ['Gear', 'Ammunition'] },
  ]);
  assert.deepEqual(plan.moves, []);
});

test('a row deleted is listed for delete and sends no change of its own', () => {
  const { model, draft } = fixture();
  const now = setRowDraft(deleteRowDraft(draft, 's-rope'), 's-rope', { qty: 1 });
  const plan = parsed(planBagTable(model, now));
  assert.deepEqual(plan.table.delete, ['s-rope']);
  assert.deepEqual(plan.table.edit, []);
});

test('a row moved to a destination is a move, its own stack; a group rename renames the path of every definition inside it', () => {
  const { model, draft } = fixture();
  let now = setRowDraft(draft, 's-quiver', { where: 'loose' });
  now = setRowDraft(now, 's-lantern', { where: 'worn' });
  now = setRowDraft(now, 's-rope', { where: 'left:the cabin' });
  now = renamePathDraft(now, ['Gear', 'Weapons'], ['Gear', 'Arms']);
  const plan = parsed(planBagTable(model, now));
  assert.deepEqual(plan.moves, [
    { stack: 's-lantern', to: 'worn' },
    { stack: 's-rope', to: 'left', place: 'the cabin' },
  ]);
  assert.deepEqual(plan.table.edit, [{ stack: 's-bow', path: ['Gear', 'Arms', 'Bows'] }]);
});

test('a row added is a table add with its ref; placed away from loose, it is also a move of new:<ref>', () => {
  const { model, draft } = fixture();
  let now = addRowDraft(draft, { name: 'Map', qty: 1, desc: 'Of the bog road', path: ['Gear', 'Paper'] });
  now = addRowDraft(now, { name: 'Cloak', qty: 1, desc: '', path: [], where: 'worn' });
  const plan = parsed(planBagTable(model, now));
  assert.deepEqual(plan.table.add, [
    { ref: 'r1', name: 'Map', qty: 1, desc: 'Of the bog road', path: ['Gear', 'Paper'] },
    { ref: 'r2', name: 'Cloak', qty: 1, desc: '', path: [] },
  ]);
  assert.deepEqual(plan.moves, [{ stack: 'new:r2', to: 'worn' }]);
});

test('a blank name adds nothing; a moved row with no other change still plans its move', () => {
  const { model, draft } = fixture();
  assert.equal(addRowDraft(draft, { name: '  ' }), draft);
  const plan = parsed(planBagTable(model, setRowDraft(draft, 's-arrows', { where: 'left:the cabin' })));
  assert.deepEqual(plan.moves, [{ stack: 's-arrows', to: 'left', place: 'the cabin' }]);
});

test('deleting a left or worn row sends it carried first, in the same Save', () => {
  const { model, draft } = fixture();
  const plan = parsed(planBagTable(model, deleteRowDraft(draft, 's-arrows-left')));
  assert.deepEqual(plan.table.delete, ['s-arrows-left']);
  assert.deepEqual(plan.moves, [{ stack: 's-arrows-left', to: 'carried', container: '' }]);
});
