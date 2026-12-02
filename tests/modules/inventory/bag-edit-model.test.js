// The Bag Edit window's model (H10): the items you hold with their category, container, place and destinations, and the containers it lists.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagEditModel } from '../../../modules/inventory/bag-edit-model.js';
import { standardInventory, stack, inventoryOf, def } from './bag-edit.helpers.js';

const row = (model, name) => model.items.find(item => item.name === name);

test('every item you hold is a row, with its category, what it is inside, and where it is left or worn', () => {
    const inv = standardInventory();
    inv.stacks['s-arrows'].in = 's-quiver';
    inv.stacks['s-bow'].equipped = 'hand';
    inv.stacks['s-lantern'].place = 'Stray Oar';
    const model = bagEditModel(inv, { people: [{ id: 'sai', name: 'Sai' }] });
    assert.equal(model.items.length, 6);
    assert.equal(row(model, 'Arrows').inside, 's-quiver');
    assert.equal(row(model, 'Yew bow').worn, 'hand');
    assert.equal(row(model, 'Lantern').place, 'Stray Oar');
    assert.deepEqual(model.places, ['Stray Oar']);
});

test('containers are the carried items that hold something; an item may go inside any carried item the nesting rule allows', () => {
    const inv = standardInventory();
    inv.stacks['s-arrows'].in = 's-quiver';
    const model = bagEditModel(inv);
    assert.deepEqual(model.containers.map(box => box.name), ['Pack', 'Quiver'], 'an empty Pack is a container by its name; the Quiver holds arrows');
    const rope = row(model, 'Rope');
    assert.ok(rope.boxes.some(box => box.name === 'Pack'));
    assert.ok(rope.boxes.some(box => box.name === 'Quiver'));
    assert.equal(rope.boxes.some(box => box.name === 'Rope'), false, 'never inside itself');
});

test('a worn item may not go inside anything; a left one is offered no container', () => {
    const inv = standardInventory();
    inv.stacks['s-bow'].equipped = 'hand';
    inv.stacks['s-rope'].place = 'Stray Oar';
    const model = bagEditModel(inv);
    assert.deepEqual(row(model, 'Yew bow').boxes, []);
    assert.deepEqual(row(model, 'Rope').boxes, []);
});

test('the people it may give to and the places already used are carried through; a traveller\'s things are theirs, anyone else\'s are left out', () => {
    const inv = standardInventory();
    inv.stacks['s-other'] = stack('s-other', 'story/rope', 1, { owner: 'sai' });
    inv.stacks['s-gone'] = stack('s-gone', 'story/rope', 1, { owner: 'kai' });
    const model = bagEditModel(inv, { people: [{ id: 'sai', name: 'Sai' }] });
    assert.equal(model.items.find(item => item.stack === 's-other')?.owner, 'sai', 'H22: a companion\'s carriers and loads are in the Bag');
    assert.equal(model.items.some(item => item.stack === 's-gone'), false);
    assert.deepEqual(model.people, [{ id: 'sai', name: 'Sai' }]);
});

test('an empty story-given Pouch or Leather backpack (stacking, goods) is listed as a container', () => {
    const inv = inventoryOf({
        defs: [def('story/pouch', 'Pouch'), def('story/lbp', 'Leather backpack'), def('story/rope', 'Rope')],
        stacks: [stack('s-pouch', 'story/pouch', 1), stack('s-lbp', 'story/lbp', 1), stack('s-rope', 'story/rope', 2)],
    });
    assert.deepEqual(bagEditModel(inv).containers.map(row => row.name), ['Leather backpack', 'Pouch']);
});
