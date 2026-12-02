// The edited Bag text as one Bag Edit (H20): each change of the text and the payload part it makes, the lines matched by position and by
// name, and the checks that stop a Save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { mockModel, ctxOf } from './bag-text.helpers.js';

function plan(change) {
  const model = mockModel();
  const start = bagText(model, { reader: 'Rav' });
  return planBagText(model, start, change(start.text), ctxOf(model));
}

test('the text as it opened changes nothing', () => {
  assert.deepEqual(plan(text => text), { payload: null, errors: [], parsed: plan(text => text).parsed, fresh: new Set() });
  assert.equal(plan(text => text.replace('Field arrows | 13 |', '  Field arrows|13  ')).payload, null, 'spaces do not matter');
});

test('a name, a count and a note edited in place are a rename, a count and a description', () => {
  const { payload } = plan(text => text.replace('Crock of salt and spices | 1 |', 'Salt crock | 2 | half full'));
  assert.deepEqual(payload, { table: { add: [], edit: [{ stack: 'salt', name: 'Salt crock', qty: 2, desc: 'half full' }], delete: [] } });
});

test('a new header is a new group path; a line moved under another header is a move', () => {
  const regrouped = plan(text => text.replace('[Carried > Gear]', '[Carried > Gear > Ammunition]'));
  assert.deepEqual(regrouped.payload.table.edit, [{ stack: 'arrows', path: ['Gear', 'Ammunition'] }, { stack: 'pack', path: ['Gear', 'Ammunition'] }]);
  assert.equal(regrouped.fresh.size, 1);
  const moved = plan(text => text.replace('Field arrows | 13 |\n', '').replace('Brass shears and sewing roll | 1 |', 'Brass shears and sewing roll | 1 |\nField arrows | 13 |'));
  assert.deepEqual(moved.payload, { table: { add: [], edit: [{ stack: 'arrows', path: ['Goods'] }], delete: [] }, moves: [{ stack: 'arrows', to: 'carried', container: 'pack' }] });
});

test('moving to Equipment of a traveller gives, to Left at leaves, to Equipment of you wears, back to Carried picks up', () => {
  const given = plan(text => text.replace('Crock of salt and spices | 1 |\n', '').replace('Herb satchel | 1 | lent for the trip', 'Herb satchel | 1 | lent for the trip\nCrock of salt and spices | 1 |'));
  assert.deepEqual(given.payload.moves, [{ stack: 'salt', to: 'give', person: 'npc_ys' }]);
  const left = plan(text => text.replace('Field arrows | 13 |\n', '') + '\nField arrows | 13 |');
  assert.deepEqual(left.payload.moves, [{ stack: 'arrows', to: 'left', place: 'North-Mire inn' }]);
  const picked = plan(text => text.replace('\nSpare bowstrings | 3 | with the innkeeper', '').replace('Field arrows | 13 |', 'Field arrows | 13 |\nSpare bowstrings | 3 | with the innkeeper'));
  assert.deepEqual(picked.payload.moves, [{ stack: 'strings', to: 'carried', container: '' }]);
  assert.deepEqual(picked.payload.table.edit, [{ stack: 'strings', path: ['Gear'] }]);
});

test('a deleted line is deleted (worn gear taken off first); a new line is added where it is written', () => {
  const { payload } = plan(text => text.replace('Horn-nocked yew bow | 1 | on the back\n', 'Skinning knife | 1 | belt\n').replace('Leather pack | 1 |', 'Leather pack | 1 |\nSteel hunting arrows | 20 | in the quiver'));
  // (the bow's line became the knife's: one line in the same place is a rename)
  assert.deepEqual(payload.table.edit, [{ stack: 'bow', name: 'Skinning knife', desc: 'belt' }]);
  assert.deepEqual(payload.table.add, [{ ref: 'r1', name: 'Steel hunting arrows', qty: 20, desc: 'in the quiver', path: ['Gear'] }]);
  const gone = plan(text => text.replace('Horn-nocked yew bow | 1 | on the back\n', ''));
  assert.deepEqual(gone.payload, { table: { add: [], edit: [], delete: ['bow'] }, moves: [{ stack: 'bow', to: 'carried', container: '' }] });
});

test('a new line that an "In" header names is a new bag, and what goes in it moves there', () => {
  const { payload, errors } = plan(text => `${text}\n\n[Carried]\nQuiver | 1\n\n[In Quiver]\nField arrows | 13 |`.replace('[Carried > Gear]\nField arrows | 13 |\n', '[Carried > Gear]\n'));
  assert.deepEqual(errors, []);
  assert.deepEqual(payload.containers, { add: [{ ref: 'c1', name: 'Quiver' }] });
  assert.deepEqual(payload.moves, [{ stack: 'arrows', to: 'carried', container: 'new:c1' }]);
});

test('a keepsake moved out of Equipment is taken back, deleted it is let go, and it keeps as it is while they hold it', () => {
  const back = plan(text => text.replace('[Equipment > Ys]\nHerb satchel | 1 | lent for the trip\n\n', '').replace('Leather pack | 1 |', 'Leather pack | 1 |\nHerb satchel | 1 | lent for the trip'));
  assert.deepEqual(back.payload, { takeBack: [{ ref: 't1', person: 'npc_ys', name: 'Herb satchel' }], table: { add: [], edit: [{ stack: 'new:t1', path: ['Gear'] }], delete: [] } });
  const packed = plan(text => text.replace('[Equipment > Ys]\nHerb satchel | 1 | lent for the trip\n\n', '').replace('Brass shears and sewing roll | 1 |', 'Brass shears and sewing roll | 1 |\nHerb satchel | 1'));
  assert.deepEqual(packed.payload.takeBack, [{ ref: 't1', person: 'npc_ys', name: 'Herb satchel', alone: true }]);
  assert.deepEqual(packed.payload.moves, [{ stack: 'new:t1', to: 'carried', container: 'pack' }]);
  const dropped = plan(text => text.replace('Herb satchel | 1 | lent for the trip\n', ''));
  assert.deepEqual(dropped.payload, { takeBack: [{ ref: 't1', person: 'npc_ys', name: 'Herb satchel', remove: true }] });
  const renamed = plan(text => text.replace('Herb satchel | 1 |', 'Herb bag | 1 |'));
  assert.match(renamed.errors[0].message, /^Line 5: Ys keeps this as it is/);
});

test('lines of one item must agree; a new line may not take a name already written; a keepsake is one item', () => {
  const model = mockModel();
  model.items.push({ ...model.items[3], stack: 'arrows2', qty: 2, inside: 'pack', path: ['Gear'] });
  const start = bagText(model, { reader: 'Rav' });
  const split = planBagText(model, start, start.text.replace('Field arrows | 13 |', 'Field darts | 13'), ctxOf(model));
  assert.match(split.errors[0].message, /^Line 8: Field arrows is also on line \d+; one item has one name/);
  assert.equal(split.payload, null);
  const twice = plan(text => `${text}\nField arrows | 4`);
  assert.match(twice.errors[0].message, /Field arrows is already on line 8; one line per item/);
  const many = plan(text => text.replace('Herb satchel | 1 | lent for the trip', 'Herb satchel | 1 | lent for the trip\nRope | 3'));
  assert.match(many.errors[0].message, /^Line 6: a keepsake is one item/);
});

test('a line it cannot read stops the Save and names its line', () => {
  const { payload, errors } = plan(text => text.replace('Fresh boar meat | 1 | wrapped in dock leaves', 'Fresh boar meat, wrapped'));
  assert.equal(payload, null);
  assert.deepEqual(errors.map(error => error.line), [13]);
});
