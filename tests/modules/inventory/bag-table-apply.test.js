// The free-form table's engine pieces (H17): a row added, edited (quantity, name, description, path) and deleted, each on the inventory directly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { addTableRow } from '../../../modules/inventory/bag-table-add.js';
import { editTableRow } from '../../../modules/inventory/bag-table-row-edit.js';
import { deleteTableRow } from '../../../modules/inventory/bag-table-row-delete.js';
import { standardInventory, plainCtx, env } from './bag-edit.helpers.js';

// (adding a stack mints its ID from the receipt's rng)
const ctx = () => { let n = 0; return { ...plainCtx(), rng: () => ((n += 0.37) % 1) }; };

test('a row added is a new carried item with its quantity, description and path', () => {
    const inv = standardInventory();
    const id = addTableRow(ctx(), inv, env, { name: 'Map', qty: 2, desc: ' Of the bog  road ', path: ['Gear', 'Paper'] });
    const stack = inv.stacks[id];
    assert.equal(stack.qty, 2);
    assert.equal(stack.place, undefined);
    assert.equal(inv.defs[stack.def].name, 'Map');
    assert.equal(inv.defs[stack.def].desc, 'Of the bog road');
    assert.deepEqual(inv.defs[stack.def].path, ['Gear', 'Paper']);
});

test('a row whose name another item has is refused', () => {
    const inv = standardInventory();
    assert.throws(() => addTableRow(ctx(), inv, env, { name: 'rope', qty: 1, desc: '', path: [] }), /already have an item called/);
});

test('a row edited: quantity down takes the difference off, up adds it; a definition\'s fields change for all its stacks', () => {
    const inv = standardInventory();
    editTableRow(plainCtx(), inv, 's-arrows', { qty: 5 });
    assert.equal(inv.stacks['s-arrows'].qty, 5);
    editTableRow(plainCtx(), inv, 's-arrows', { qty: 9 });
    assert.equal(inv.stacks['s-arrows'].qty, 9);
    editTableRow(plainCtx(), inv, 's-arrows', { desc: 'Ash, fletched' });
    assert.equal(inv.defs['story/arrows'].desc, 'Ash, fletched');
    editTableRow(plainCtx(), inv, 's-arrows', { desc: '' });
    assert.equal(inv.defs['story/arrows'].desc, undefined);
    editTableRow(plainCtx(), inv, 's-arrows', { path: ['Gear', 'Ammunition'] });
    assert.deepEqual(inv.defs['story/arrows'].path, ['Gear', 'Ammunition']);
    editTableRow(plainCtx(), inv, 's-arrows', { path: [] });
    assert.equal(inv.defs['story/arrows'].path, undefined);
});

test('a quantity above one is refused for a thing that does not stack; for gear it is left to the Save, which makes the pieces', () => {
    const inv = standardInventory();
    assert.throws(() => editTableRow(plainCtx(), inv, 's-lantern', { qty: 2 }), /does not stack/);
    editTableRow(plainCtx(), inv, 's-bow', { qty: 2 });
    assert.equal(inv.stacks['s-bow'].qty, 1);
});

test('a rename onto a name in use points the stack at that item (H20); a blank name is refused', () => {
    const inv = standardInventory();
    assert.throws(() => editTableRow(plainCtx(), inv, 's-rope', { name: 'Lantern' }), /Lantern does not stack/);
    editTableRow(plainCtx(), inv, 's-arrows', { name: 'rope' });
    assert.equal(inv.stacks['s-arrows'].def, 'story/rope');
    assert.equal(inv.defs['story/arrows'].name, 'Arrows', 'the item it was keeps its name');
    assert.throws(() => editTableRow(plainCtx(), inv, 's-rope', { name: '' }));
    editTableRow(plainCtx(), inv, 's-rope', { name: 'Hemp rope' });
    assert.equal(inv.defs['story/rope'].name, 'Hemp rope');
});

test('a row deleted is taken out; a container\'s contents go Carried, loose', () => {
    const inv = standardInventory();
    inv.stacks['s-arrows'].in = 's-quiver';
    deleteTableRow(plainCtx(), inv, 's-quiver');
    assert.equal(inv.stacks['s-quiver'], undefined);
    assert.equal(inv.stacks['s-arrows'].in, undefined);
    deleteTableRow(plainCtx(), inv, 's-rope');
    assert.equal(inv.stacks['s-rope'], undefined);
});

test('a worn item is refused until it is taken off', () => {
    const inv = standardInventory();
    inv.stacks['s-bow'].equipped = 'weapon';
    assert.throws(() => deleteTableRow(plainCtx(), inv, 's-bow'), /Take Yew bow off/);
});
