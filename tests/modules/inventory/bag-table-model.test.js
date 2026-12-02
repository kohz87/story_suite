// The free-form table's model (H17): each item with its category path (its own, else its kind's group) and its description.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagTableModel, pathOfDef } from '../../../modules/inventory/bag-table-model.js';
import { standardInventory, def } from './bag-edit.helpers.js';

test('an item with no path of its own sits under its kind\'s group name', () => {
    const model = bagTableModel(standardInventory(), { people: [] });
    const rope = model.items.find(item => item.name === 'Rope');
    assert.deepEqual(rope.path, ['Goods']);
    assert.equal(rope.defId, 'story/rope');
    assert.equal(rope.desc, '');
});

test('an item with a path of its own keeps it, and its description is the definition\'s', () => {
    const inv = standardInventory();
    inv.defs['story/bow'].path = ['Gear', 'Weapons', 'Bows'];
    inv.defs['story/bow'].desc = '  A yew   bow.  ';
    const model = bagTableModel(inv);
    const bow = model.items.find(item => item.name === 'Yew bow');
    assert.deepEqual(bow.path, ['Gear', 'Weapons', 'Bows']);
    assert.equal(bow.desc, 'A yew bow.');
    assert.equal(bow.defId, 'story/bow');
});

test('the model keeps bagEditModel\'s people, places and containers', () => {
    const model = bagTableModel(standardInventory(), { people: [{ id: 'sai', name: 'Sai' }] });
    assert.deepEqual(model.people, [{ id: 'sai', name: 'Sai' }]);
    assert.ok(model.containers.some(box => box.name === 'Pack'));
});

test('pathOfDef: an empty or missing path is the kind\'s group', () => {
    assert.deepEqual(pathOfDef(def('story/x', 'X', { kind: 'equipment' })), ['Gear']);
    assert.deepEqual(pathOfDef({ kind: 'goods', path: [] }), ['Goods']);
    assert.deepEqual(pathOfDef({ kind: 'goods', path: ['Kit', 'Ropes'] }), ['Kit', 'Ropes']);
});
