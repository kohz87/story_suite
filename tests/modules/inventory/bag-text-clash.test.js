// The Bag text where lines could be taken for one another (H20 review): a delete and an add in different groups stay a delete and an add, a
// rename onto another item's name is refused, two bags of one name are told apart, a traveller who shares your name keeps their group, and a
// line renamed under a header renamed in the same Save stays that line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { mockModel, ctxOf } from './bag-text.helpers.js';

function plan(change, model = mockModel(), ctx = ctxOf(model)) {
  const start = bagText(model, { reader: ctx.reader });
  return planBagText(model, start, change(start.text), ctx);
}

test('a line deleted in one group and a new one written in another are a delete and an add, not a rename', () => {
  const { payload, errors } = plan(text => `${text.replace('\n\n[Left at > North-Mire inn > Goods]\nSpare bowstrings | 3 | with the innkeeper', '')}\n\n[Carried > Food]\nApple | 4 | red`);
  assert.deepEqual(errors, []);
  assert.deepEqual(payload, { table: { add: [{ ref: 'r1', name: 'Apple', qty: 4, desc: 'red', path: ['Food'] }], edit: [], delete: ['strings'] } });
});

test('a line renamed onto the name of another item in the text is refused, so that item is not changed too', () => {
  const onto = plan(text => text.replace('Fresh boar meat | 1 | wrapped in dock leaves', 'Crock of salt and spices | 1 | smoked'));
  assert.equal(onto.payload, null);
  assert.match(onto.errors[0].message, /^Line 13: Crock of salt and spices is already on line 12; one line per item/);
  const moved = plan(text => text.replace('Fresh boar meat | 1 | wrapped in dock leaves\n', '') + '\n\n[Carried > Food]\nCrock of salt and spices | 1 | smoked');
  assert.equal(moved.payload, null, 'renamed and moved: still refused (it may be the same line, or a new one)');
  const swap = plan(text => text.replace('Crock of salt and spices | 1 |', 'Salt pot | 1 |').replace('Fresh boar meat | 1 |', 'Crock of salt and spices | 1 |'));
  // (the old name written again is that item's line: the salt keeps its name and takes the note, the meat is renamed)
  assert.deepEqual([swap.errors, swap.payload.table.edit], [[], [{ stack: 'meat', name: 'Salt pot', desc: '' }, { stack: 'salt', desc: 'wrapped in dock leaves' }]]);
  assert.equal(plan(text => text.replace('Fresh boar meat | 1 |', 'Boar meat | 1 |')).errors.length, 0, 'a new name is fine');
});

test('two bags of one name are written apart, open with no error and take what is moved into the second', () => {
  const model = mockModel();
  model.items.push({ ...model.items[4], stack: 'pack2', inside: null });
  model.items.push({ ...model.items[5], stack: 'thread', defId: 'story/thread', def: 'story/thread', name: 'Thread', inside: 'pack2' });
  model.containers.push({ stack: 'pack2', name: 'Leather pack', holds: 1 });
  const start = bagText(model, { reader: 'Rav' });
  assert.match(start.text, /\nLeather pack \| 1 \|\nLeather pack \(2\) \| 1 \|\n/);
  assert.match(start.text, /\[In Leather pack \(2\) > Goods\]\nThread \| 1 \|/);
  const same = plan(text => text, model);
  assert.deepEqual([same.errors, same.payload], [[], null]);
  const counted = plan(text => text.replace('Field arrows | 13 |', 'Field arrows | 12 |'), model);
  assert.deepEqual(counted.payload, { table: { add: [], edit: [{ stack: 'arrows', qty: 12 }], delete: [] } });
  const moved = plan(text => text.replace('Brass shears and sewing roll | 1 |\n', '').replace('Thread | 1 |', 'Thread | 1 |\nBrass shears and sewing roll | 1 |'), model);
  assert.deepEqual(moved.payload.moves, [{ stack: 'shears', to: 'carried', container: 'pack2' }]);
  const renamed = plan(text => text.replaceAll('Leather pack (2)', 'Satchel'), model);
  assert.match(renamed.errors[0].message, /one item has one name/);
});

test('a traveller who shares your name keeps their Equipment group; yours is written [Equipment > You]', () => {
  const model = mockModel();
  const ctx = { reader: 'Ys', people: model.people };
  const start = bagText(model, { reader: 'Ys' });
  assert.match(start.text, /^\[Equipment > You\]\nHorn-nocked yew bow/);
  assert.match(start.text, /\[Equipment > Ys\]\nHerb satchel \| 1 \| lent for the trip/);
  const same = plan(text => text, model, ctx);
  assert.deepEqual([same.errors, same.payload], [[], null]);
  assert.equal(same.parsed.groups.find(group => group.root.kind === 'keep').root.person.id, 'npc_ys');
});

test('a line renamed under a header renamed in the same Save is still that line (a rename, not a delete and an add)', () => {
  const group = plan(text => text.replace('[Carried > Supplies]\nCrock of salt and spices | 1 |', '[Carried > Food]\nSalt crock | 1 |'));
  assert.deepEqual(group.errors, []);
  assert.deepEqual(group.payload.table, { add: [], edit: [{ stack: 'salt', name: 'Salt crock', path: ['Food'] }, { stack: 'meat', path: ['Food'] }], delete: [] });
  const bag = plan(text => text.replace('Leather pack | 1 |', 'Satchel | 1 |').replace('[In Leather pack > Goods]\nBrass shears and sewing roll', '[In Satchel > Goods]\nSewing kit'));
  assert.deepEqual(bag.errors, []);
  assert.deepEqual(bag.payload.table, { add: [], edit: [{ stack: 'pack', name: 'Satchel' }, { stack: 'shears', name: 'Sewing kit' }], delete: [] });
  assert.equal(bag.payload.moves, undefined);
  const alone = plan(text => text.replace('[In Leather pack > Goods]\nBrass shears and sewing roll', '[In Leather pack > Tools]\nSewing kit'));
  assert.deepEqual(alone.payload.table, { add: [], edit: [{ stack: 'shears', name: 'Sewing kit', path: ['Tools'] }], delete: [] });
  // (a whole group deleted and a group of the same root written somewhere else are not one header edited)
  const elsewhere = plan(text => `${text.replace('[Carried > Supplies]\nCrock of salt and spices | 1 |\nFresh boar meat | 1 | wrapped in dock leaves\n\n', '')}\n\n[Carried > Food]\nApple | 4 | red`);
  assert.deepEqual(elsewhere.payload.table, { add: [{ ref: 'r1', name: 'Apple', qty: 4, desc: 'red', path: ['Food'] }], edit: [], delete: ['salt', 'meat'] });
});
