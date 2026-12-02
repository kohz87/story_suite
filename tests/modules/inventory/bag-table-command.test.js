// `inventory.bagEdit` with the free-form table (H17): new rows, edits and deletes in one Save, with the moves; a refusal leaves everything as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagHarness, standardInventory } from './bag-edit.helpers.js';
import { bagEditWitness } from '../../../modules/inventory/bag-edit-witness.js';
import { bagTableModel } from '../../../modules/inventory/bag-table-model.js';

const named = (inv, name) => Object.values(inv.stacks).find(item => inv.defs[item.def].name === name);

test('one Save adds a row, edits two, moves one into the new box and deletes one', () => {
    const bag = bagHarness(standardInventory());
    const result = bag.run({
        table: {
            add: [{ ref: 'r1', name: 'Map', qty: 1, desc: 'Of the bog', path: ['Paper', 'Maps'] }],
            edit: [{ stack: 's-arrows', qty: 20, path: ['Gear', 'Weapons', 'Bows'] }, { stack: 's-rope', desc: 'Hemp' }],
            delete: ['s-lantern'],
        },
        moves: [{ stack: 's-rope', to: 'carried', container: 's-pack' }],
    });
    assert.equal(result.ok, true, result.message);
    const inv = bag.inv();
    assert.deepEqual(inv.defs[named(inv, 'Map').def].path, ['Paper', 'Maps']);
    assert.equal(inv.stacks['s-arrows'].qty, 20);
    assert.deepEqual(inv.defs['story/arrows'].path, ['Gear', 'Weapons', 'Bows']);
    assert.equal(inv.defs['story/rope'].desc, 'Hemp');
    assert.equal(inv.stacks['s-rope'].in, 's-pack');
    assert.equal(inv.stacks['s-lantern'], undefined);
});

test('a new row can be moved in the same Save by its ref', () => {
    const bag = bagHarness(standardInventory());
    const result = bag.run({ table: { add: [{ ref: 'r1', name: 'Map', qty: 1, desc: '', path: [] }] }, moves: [{ stack: 'new:r1', to: 'carried', container: 's-pack' }] });
    assert.equal(result.ok, true, result.message);
    assert.equal(named(bag.inv(), 'Map').in, 's-pack');
});

test('one refused part (a name another item has) leaves the whole Save off', () => {
    const bag = bagHarness(standardInventory());
    const before = JSON.stringify(bag.inv());
    const result = bag.run({ table: { add: [{ ref: 'r1', name: 'Rope', qty: 1, desc: '', path: [] }], edit: [{ stack: 's-arrows', qty: 3 }] } });
    assert.equal(result.ok, false);
    assert.equal(JSON.stringify(bag.inv()), before);
});

test('the table model shows the path set, and a bag-noun item is a container only as a single item', () => {
    const inv = standardInventory();
    inv.stacks['s-rope'].qty = 1;
    const bag = bagHarness(inv);
    bag.run({ table: { edit: [{ stack: 's-arrows', path: ['Ammo'] }] } });
    const model = bagTableModel(bag.inv());
    assert.deepEqual(model.items.find(item => item.stack === 's-arrows').path, ['Ammo']);
    assert.deepEqual(model.items.find(item => item.stack === 's-bow').path, ['Gear']);
    const flour = standardInventory();
    flour.defs['story/flour'] = { ...flour.defs['story/rope'], id: 'story/flour', name: 'Bag of flour' };
    flour.stacks['s-flour'] = { ...flour.stacks['s-rope'], id: 's-flour', def: 'story/flour', qty: 3 };
    assert.equal(bagTableModel(flour).containers.some(box => box.name === 'Bag of flour'), false, 'a stack of three is goods');
    flour.stacks['s-flour'].qty = 1;
    assert.equal(bagTableModel(flour).containers.some(box => box.name === 'Bag of flour'), true, 'one is a bag');
});

test('a left item is picked up and deleted in one Save, as the table plans it', () => {
    const inv = standardInventory();
    inv.stacks['s-lantern'].place = 'Stray Oar';
    inv.stacks['s-bow'].equipped = 'hand';
    const bag = bagHarness(inv);
    const result = bag.run({ table: { delete: ['s-lantern', 's-bow'] }, moves: [{ stack: 's-lantern', to: 'carried', container: '' }, { stack: 's-bow', to: 'carried', container: '' }] });
    assert.equal(result.ok, true, result.message);
    assert.equal(bag.inv().stacks['s-lantern'], undefined);
    assert.equal(bag.inv().stacks['s-bow'], undefined);
});

test('the replay witness reads a table edit\'s stack and its definition\'s name, description and path', () => {
    const inv = standardInventory();
    const payload = { table: { edit: [{ stack: 's-rope', desc: 'Hemp' }] }, moves: [] };
    const before = JSON.stringify(bagEditWitness(inv, payload));
    assert.match(before, /s-rope/);
    inv.defs['story/rope'].desc = 'Changed meanwhile';
    assert.notEqual(JSON.stringify(bagEditWitness(inv, payload)), before);
    inv.defs['story/rope'].path = ['Camp'];
    assert.match(JSON.stringify(bagEditWitness(inv, payload)), /Camp/);
});

test('deleting a left stack when the same item is also carried removes the left one only', () => {
    const inv = standardInventory();
    inv.stacks['s-rope-left'] = { ...inv.stacks['s-rope'], id: 's-rope-left', qty: 3, place: 'the cabin' };
    const bag = bagHarness(inv);
    const result = bag.run({ table: { delete: ['s-rope-left'] } });
    assert.equal(result.ok, true, result.message);
    assert.equal(bag.inv().stacks['s-rope-left'], undefined);
    assert.equal(bag.inv().stacks['s-rope'].qty, inv.stacks['s-rope'].qty);
});

test('a pack carried as a bag can be deleted', () => {
    const inv = standardInventory();
    inv.stacks['s-pack'].equipped = 'bag';
    const bag = bagHarness(inv);
    const result = bag.run({ table: { delete: ['s-pack'] } });
    assert.equal(result.ok, true, result.message);
    assert.equal(bag.inv().stacks['s-pack'], undefined);
});

test('a name set on one stack of a shared item renames the item for every stack, with its description and path', () => {
    const inv = standardInventory();
    inv.stacks['s-rope2'] = { ...inv.stacks['s-rope'], id: 's-rope2' };
    const bag = bagHarness(inv);
    const result = bag.run({ table: { edit: [{ stack: 's-rope', name: 'Hemp rope', desc: 'Strong', path: ['Camp'] }] } });
    assert.equal(result.ok, true, result.message);
    const after = bag.inv();
    assert.equal(after.stacks['s-rope'].def, after.stacks['s-rope2'].def);
    assert.deepEqual([after.defs[after.stacks['s-rope2'].def].name, after.defs[after.stacks['s-rope2'].def].desc, after.defs[after.stacks['s-rope2'].def].path], ['Hemp rope', 'Strong', ['Camp']]);
});

test('a rename does not rename the same item when another person carries it', () => {
    const inv = standardInventory();
    inv.stacks['s-sai-rope'] = { ...inv.stacks['s-rope'], id: 's-sai-rope', owner: 'sai' };
    const bag = bagHarness(inv);
    const result = bag.run({ table: { edit: [{ stack: 's-rope', name: 'Hemp rope' }] } });
    assert.equal(result.ok, true, result.message);
    const after = bag.inv();
    assert.equal(after.defs[after.stacks['s-rope'].def].name, 'Hemp rope');
    assert.equal(after.defs[after.stacks['s-sai-rope'].def].name, 'Rope', 'the other person keeps the old name');
});
