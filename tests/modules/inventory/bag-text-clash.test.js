// The Bag text where lines could be taken for one another (H20 review; H22 Bag v4 headers): a delete and an add in different groups stay a
// delete and an add, a rename onto another item's name is refused, two bags of one name are told apart, a traveller who shares your name keeps
// their group, a line renamed under a header renamed in the same Save stays that line, and a header pairing that would be a guess stays a
// delete and an add.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { richModel as mockModel, ctxOf } from './bag-text.helpers.js';

function plan(change, model = mockModel(), ctx = ctxOf(model)) {
  const start = bagText(model, { reader: ctx.reader });
  return planBagText(model, start, change(start.text), ctx);
}

test('a line deleted in one group and a new one written in another are a delete and an add, not a rename', () => {
  const { payload, errors } = plan(text => `${text.replace('\n\n[Assets > North-Mire inn > Goods]\nSpare bowstrings | 3 | with the innkeeper', '')}\n\n[Inventory > Rav > Food]\nApple | 4 | red`);
  assert.deepEqual(errors, []);
  assert.deepEqual(payload, { table: { add: [{ ref: 'r1', name: 'Apple', qty: 4, desc: 'red', path: ['Food'] }], edit: [], delete: ['strings'] } });
});

test('a line renamed onto the name of another item in the text is refused, so that item is not changed too', () => {
  const onto = plan(text => text.replace('Fresh boar meat | 1 | wrapped in dock leaves', 'Crock of salt and spices | 1 | smoked'));
  assert.equal(onto.payload, null);
  assert.match(onto.errors[0].message, /^Line 8: Crock of salt and spices is already on line 7; one line per item/);
  const moved = plan(text => text.replace('Fresh boar meat | 1 | wrapped in dock leaves\n', '') + '\n\n[Inventory > Rav > Food]\nCrock of salt and spices | 1 | smoked');
  assert.equal(moved.payload, null, 'renamed and moved: still refused (it may be the same line, or a new one)');
  const swap = plan(text => text.replace('Crock of salt and spices | 1 |', 'Salt pot | 1 |').replace('Fresh boar meat | 1 |', 'Crock of salt and spices | 1 |'));
  // (the old name written again is that item's line: the salt keeps its name and takes the note, the meat is renamed)
  assert.deepEqual([swap.errors, swap.payload.table.edit], [[], [{ stack: 'meat', name: 'Salt pot', desc: '' }, { stack: 'salt', desc: 'wrapped in dock leaves' }]]);
  assert.equal(plan(text => text.replace('Fresh boar meat | 1 |', 'Boar meat | 1 |')).errors.length, 0, 'a new name is fine');
});

test('two bags of one name are written apart, open with no error and take what is moved into the second', () => {
  const model = mockModel();
  model.items.push({ ...model.items[4], stack: 'pack2' });
  model.items.push({ ...model.items[5], stack: 'thread', defId: 'story/thread', def: 'story/thread', name: 'Thread', inside: 'pack2', ownPath: [] });
  const start = bagText(model, { reader: 'Rav' });
  assert.match(start.text, /\[Inventory > Rav > Leather pack \(2\) \| 10\]\nThread \| 1 \|/);
  const same = plan(text => text, model);
  assert.deepEqual([same.errors, same.payload], [[], null]);
  const counted = plan(text => text.replace('Field arrows | 13 |', 'Field arrows | 12 |'), model);
  assert.deepEqual(counted.payload, { table: { add: [], edit: [{ stack: 'arrows', qty: 12 }], delete: [] } });
  const moved = plan(text => text.replace('Brass shears and sewing roll | 1 |\n', '').replace('Thread | 1 |', 'Thread | 1 |\nBrass shears and sewing roll | 1 |'), model);
  assert.deepEqual(moved.payload.moves, [{ stack: 'shears', to: 'carried', container: 'pack2' }]);
  assert.deepEqual(moved.payload.table.edit, [{ stack: 'shears', path: [] }]);
});

test('a traveller who shares your name keeps their groups; yours are written [Inventory > You]', () => {
  const model = mockModel();
  const ctx = { reader: 'Ys', people: model.people };
  const start = bagText(model, { reader: 'Ys' });
  assert.match(start.text, /\n\[Inventory > You > Equipment\]\nHorn-nocked yew bow/);
  assert.match(start.text, /\[Inventory > Ys \| 30\]\n\n\[Inventory > Ys > Equipment\]\nHerb satchel \| 1 \| lent for the trip/);
  const same = plan(text => text, model, ctx);
  assert.deepEqual([same.errors, same.payload], [[], null]);
  assert.equal(same.parsed.groups.find(group => group.root.kind === 'keep').root.person.id, 'npc_ys');
});

test('a line renamed under a header renamed in the same Save is still that line (a rename, not a delete and an add)', () => {
  const group = plan(text => text.replace('[Inventory > Rav > Supplies]\nCrock of salt and spices | 1 |', '[Inventory > Rav > Food]\nSalt crock | 1 |'));
  assert.deepEqual(group.errors, []);
  assert.deepEqual(group.payload.table, { add: [], edit: [{ stack: 'salt', name: 'Salt crock', path: ['Food'] }, { stack: 'meat', path: ['Food'] }], delete: [] });
  const bag = plan(text => text.replace('[Inventory > Rav > Leather pack | 10]', '[Inventory > Rav > Satchel | 10]').replace('[Inventory > Rav > Leather pack > Goods]\nBrass shears and sewing roll', '[Inventory > Rav > Satchel > Goods]\nSewing kit'));
  assert.deepEqual(bag.errors, []);
  assert.deepEqual(bag.payload.table, { add: [], edit: [{ stack: 'pack', name: 'Satchel' }, { stack: 'shears', name: 'Sewing kit' }], delete: [] });
  assert.equal(bag.payload.moves, undefined);
  const alone = plan(text => text.replace('[Inventory > Rav > Leather pack > Goods]\nBrass shears and sewing roll', '[Inventory > Rav > Leather pack > Tools]\nSewing kit'));
  assert.deepEqual(alone.payload.table, { add: [], edit: [{ stack: 'shears', name: 'Sewing kit', path: ['Tools'] }], delete: [] });
  // (a whole group deleted and a group of the same root written somewhere else are not one header edited)
  const elsewhere = plan(text => `${text.replace('[Inventory > Rav > Supplies]\nCrock of salt and spices | 1 |\nFresh boar meat | 1 | wrapped in dock leaves\n\n', '')}\n\n[Inventory > Rav > Food]\nApple | 4 | red`);
  assert.deepEqual(elsewhere.payload.table, { add: [{ ref: 'r1', name: 'Apple', qty: 4, desc: 'red', path: ['Food'] }], edit: [], delete: ['salt', 'meat'] });
});

const SUPPLIES = '[Inventory > Rav > Supplies]\nCrock of salt and spices | 1 |\nFresh boar meat | 1 | wrapped in dock leaves';
const GOODS = '[Inventory > Rav > Leather pack > Goods]\nBrass shears and sewing roll | 1 |';

test('a renamed header is not guessed when a new group of the same kind is written beside it: a delete and adds, in either order', () => {
  const food = '[Inventory > Rav > Food]\nSalt crock | 1 |\nBoar meat | 1 | wrapped in dock leaves';
  const tools = '[Inventory > Rav > Tools]\nRope | 1 |';
  const salt = { name: 'Salt crock', qty: 1, desc: '', path: ['Food'] };
  const meat = { name: 'Boar meat', qty: 1, desc: 'wrapped in dock leaves', path: ['Food'] };
  const rope = { name: 'Rope', qty: 1, desc: '', path: ['Tools'] };
  const before = plan(text => text.replace(SUPPLIES, `${tools}\n\n${food}`));
  assert.deepEqual(before.payload.table, { add: [{ ref: 'r1', ...rope }, { ref: 'r2', ...salt }, { ref: 'r3', ...meat }], edit: [], delete: ['salt', 'meat'] });
  const after = plan(text => text.replace(SUPPLIES, `${food}\n\n${tools}`));
  assert.deepEqual(after.payload.table, { add: [{ ref: 'r1', ...salt }, { ref: 'r2', ...meat }, { ref: 'r3', ...rope }], edit: [], delete: ['salt', 'meat'] });
  const spare = '[Inventory > Rav > Leather pack > Spare]\nNeedle | 1 |';
  const kit = '[Inventory > Rav > Leather pack > Tools]\nSewing kit | 1 |';
  const needle = { name: 'Needle', qty: 1, desc: '', path: ['Spare'] };
  const sewing = { name: 'Sewing kit', qty: 1, desc: '', path: ['Tools'] };
  const into = [{ stack: 'new:r1', to: 'carried', container: 'pack' }, { stack: 'new:r2', to: 'carried', container: 'pack' }];
  const above = plan(text => text.replace(GOODS, `${spare}\n\n${kit}`));
  assert.deepEqual([above.payload.table, above.payload.moves], [{ add: [{ ref: 'r1', ...needle }, { ref: 'r2', ...sewing }], edit: [], delete: ['shears'] }, into]);
  const below = plan(text => text.replace(GOODS, `${kit}\n\n${spare}`));
  assert.deepEqual([below.payload.table, below.payload.moves], [{ add: [{ ref: 'r1', ...sewing }, { ref: 'r2', ...needle }], edit: [], delete: ['shears'] }, into]);
});

test('a line given to a traveller does not join its old Inventory header to theirs: the item deleted beside it stays deleted', () => {
  const model = mockModel();
  model.people.push({ id: 'npc_sai', name: 'Sai', keepsakes: [] });
  const { errors, payload } = plan(text => text.replace(SUPPLIES, '[Inventory > Sai > Equipment]\nRope | 1 |\nFresh boar meat | 1 | wrapped in dock leaves'), model);
  assert.deepEqual(errors, []);
  assert.deepEqual(payload.table, { add: [{ ref: 'r1', name: 'Rope', qty: 1, desc: '', path: [] }], edit: [], delete: ['salt'] });
  assert.deepEqual(payload.moves, [{ stack: 'meat', to: 'give', person: 'npc_sai' }, { stack: 'new:r1', to: 'give', person: 'npc_sai' }]);
});
