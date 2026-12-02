// The free-form table's draft (H17): the draft from a model, the row changes, a drop on a group or a destination, and a group rename.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagTableModel } from '../../../../modules/inventory/bag-table-model.js';
import { standardInventory } from '../../../modules/inventory/bag-edit.helpers.js';
import { newTableDraft, setRowDraft, addRowDraft, deleteRowDraft } from '../../../../ui/tabs/bag/be-table-draft.js';
import { setRowFieldDraft, renamePathDraft } from '../../../../ui/tabs/bag/be-table-draft-fields.js';
import { dropOn } from '../../../../ui/tabs/bag/be-table-drop.js';
import { visibleViews } from '../../../../ui/tabs/bag/be-table-groups.js';
import { groupsNow } from '../../../../ui/tabs/bag/be-table-moveto.js';

const fresh = () => { const model = bagTableModel(standardInventory()); return { model, draft: newTableDraft(model) }; };

test('the draft holds every item\'s quantity, destination, and its definition\'s fields', () => {
  const { draft } = fresh();
  assert.deepEqual(draft.rows['s-arrows'], { def: 'story/arrows', qty: 12, where: 'loose', deleted: false });
  assert.deepEqual(draft.rows['s-quiver'].where, 'loose');
  assert.deepEqual(draft.defs['story/rope'], { name: 'Rope', desc: '', path: ['Goods'] });
  assert.deepEqual(draft.added, []);
});

test('a row\'s quantity and destination change; a blank name is no change; a deleted row stays keyed until Save', () => {
  const { draft } = fresh();
  assert.equal(setRowFieldDraft(draft, 's-rope', 'name', '   '), draft);
  const now = setRowDraft(draft, 's-rope', { qty: 3, where: 'in:s-quiver' });
  assert.equal(now.rows['s-rope'].qty, 3);
  assert.equal(now.rows['s-rope'].where, 'in:s-quiver');
  assert.equal(deleteRowDraft(now, 's-rope').rows['s-rope'].deleted, true);
});

test('a row added is keyed new:<ref>; deleting it drops it; renaming it renames the added row', () => {
  const { draft } = fresh();
  const added = addRowDraft(draft, { name: 'Map', qty: 0, desc: ' x ', path: ['Gear'] });
  assert.equal(added.added[0].qty, 1);
  assert.equal(added.added[0].desc, 'x');
  const renamed = setRowFieldDraft(added, 'new:r1', 'name', ' Chart ');
  assert.equal(renamed.added[0].name, 'Chart');
  assert.equal(deleteRowDraft(renamed, 'new:r1').added.length, 0);
});

test('a drop on a group sets the row\'s category; on a destination, the row\'s destination', () => {
  const { draft } = fresh();
  assert.deepEqual(dropOn(draft, 's-rope', { group: ['Gear', 'Kit'] }).defs['story/rope'].path, ['Gear', 'Kit']);
  assert.equal(dropOn(draft, 's-rope', { where: 'worn' }).rows['s-rope'].where, 'worn');
  assert.equal(dropOn(draft, 'new:r9', { where: 'worn' }), draft);
});

test('a group rename rewrites every path inside it, and the visible groups follow', () => {
  const { model, draft } = fresh();
  const now = renamePathDraft(dropOn(draft, 's-rope', { group: ['Gear', 'Kit'] }), ['Gear'], ['Equipment']);
  assert.deepEqual(now.defs['story/rope'].path, ['Equipment', 'Kit']);
  assert.deepEqual(now.defs['story/bow'].path, ['Equipment']);
  assert.deepEqual(groupsNow(now), ['Equipment', 'Equipment / Kit', 'Goods']);
  const views = visibleViews(model, now);
  assert.equal(views.length, model.items.length);
});

test('deleted rows are left out of the visible groups; added rows show at Goods when they have no category', () => {
  const { model, draft } = fresh();
  const now = addRowDraft(deleteRowDraft(draft, 's-rope'), { name: 'Coin', qty: 2 });
  const views = visibleViews(model, now);
  assert.equal(views.some(view => view.key === 's-rope'), false);
  assert.deepEqual(views.find(view => view.key === 'new:r1').path, ['Goods']);
});

test('the quantity of a row added in this Save can be edited, and a row with no category is Goods', () => {
  const { draft } = fresh();
  const added = addRowDraft(draft, { name: 'Candle', qty: 1, desc: '', path: [] });
  assert.deepEqual(added.added[0].path, ['Goods']);
  assert.equal(setRowDraft(added, 'new:r1', { qty: 5 }).added[0].qty, 5);
});
