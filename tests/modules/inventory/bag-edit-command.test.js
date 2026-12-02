// `inventory.bagEdit` (H10): one Save applies its categories, containers, moves and removals together; a refused part refuses the whole Save.
// Run on a stand-in module (bag-edit.helpers.js): no people or map state, so giving and the place names are covered only by their refusals.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagHarness, standardInventory } from './bag-edit.helpers.js';
import { categoryList } from '../../../modules/inventory/bag-categories.js';

const locate = (inv, name) => Object.values(inv.stacks).filter(item => inv.defs[item.def].name === name);

test('one Save makes a container, puts an item in it, and makes a category, with nothing else changed', () => {
    const bag = bagHarness(standardInventory());
    const result = bag.run({
        categories: { add: [{ ref: 'c1', name: 'Herbs' }], set: [{ stack: 's-rope', group: 'new:c1' }] },
        containers: { add: [{ ref: 'k1', name: 'Sack' }] },
        moves: [{ stack: 's-arrows', to: 'carried', container: 'new:k1' }],
    });
    assert.equal(result.ok, true, result.message);
    const inv = bag.inv();
    const sack = locate(inv, 'Sack')[0];
    assert.equal(sack.qty, 1);
    assert.equal(locate(inv, 'Arrows')[0].in, sack.id);
    assert.equal(inv.defs['story/rope'].group, 'grp-herbs');
    assert.equal(inv.defs['story/rope'].kind, 'goods', 'a reader category never changes the kind');
    assert.equal(inv.defs['story/bow'].group, undefined);
});

test('a category order names every category; any other order is refused and nothing changes', () => {
    const bag = bagHarness(standardInventory());
    const before = JSON.stringify(bag.inv());
    const ids = categoryList(bag.inv()).map(row => row.id);
    assert.equal(bag.run({ categories: { order: ids.slice(1) } }).ok, false);
    assert.equal(JSON.stringify(bag.inv()), before);
    assert.equal(bag.run({ categories: { order: [...ids].reverse() } }).ok, true);
    assert.deepEqual(categoryList(bag.inv()).map(row => row.id), [...ids].reverse());
});

test('a container removed with a container nested in it: its contents go loose, the nested one keeps what it holds', () => {
    const inv = standardInventory();
    inv.stacks['s-quiver'].in = 's-pack';
    inv.stacks['s-arrows'].in = 's-quiver';
    const bag = bagHarness(inv);
    assert.equal(bag.run({ containers: { remove: ['s-pack'] } }).ok, true);
    const after = bag.inv();
    assert.equal(after.stacks['s-pack'], undefined);
    assert.equal(after.stacks['s-quiver'].in, undefined);
    assert.equal(after.stacks['s-arrows'].in, 's-quiver');
});

test('a move into a container the same Save removes is refused, and the whole Save is refused with it', () => {
    const inv = standardInventory();
    const bag = bagHarness(inv);
    const before = JSON.stringify(bag.inv());
    const result = bag.run({
        categories: { rename: [{ id: 'goods', name: 'Odds' }] },
        containers: { remove: ['s-quiver'] },
        moves: [{ stack: 's-rope', to: 'carried', container: 's-quiver' }],
    });
    assert.equal(result.ok, false);
    assert.equal(JSON.stringify(bag.inv()), before, 'the rename did not happen either');
});

test('a bad move anywhere in the Save refuses all of it (the atomic refusal)', () => {
    const bag = bagHarness(standardInventory());
    const before = JSON.stringify(bag.inv());
    const result = bag.run({
        containers: { add: [{ ref: 'k1', name: 'Sack' }] },
        moves: [
            { stack: 's-arrows', to: 'carried', container: 'new:k1' },
            { stack: 's-rope', to: 'carried', container: 's-nothing' },
        ],
    });
    assert.equal(result.ok, false, 'a container that is not carried: the rope cannot go in it');
    assert.equal(JSON.stringify(bag.inv()), before);
});

test('a container nested two levels deep is the most the Save may make', () => {
    const inv = standardInventory();
    inv.stacks['s-quiver'].in = 's-pack';
    inv.stacks['s-arrows'].in = 's-quiver';
    const bag = bagHarness(inv);
    const result = bag.run({ moves: [{ stack: 's-rope', to: 'carried', container: 's-quiver' }] });
    assert.equal(result.ok, true, 'quiver in pack, rope in quiver: two levels');
    const third = bagHarness(inv);
    assert.equal(third.run({ moves: [{ stack: 's-lantern', to: 'carried', container: 's-arrows' }] }).ok, false, 'a third level is refused');
});

test('wearing an equipment item through the Save equips it in its slot; taking it off puts it loose', () => {
    const bag = bagHarness(standardInventory());
    assert.equal(bag.run({ moves: [{ stack: 's-bow', to: 'worn' }] }).ok, true);
    assert.equal(bag.inv().stacks['s-bow'].equipped, 'weapon');
    assert.equal(bag.run({ moves: [{ stack: 's-bow', to: 'carried', container: '' }] }).ok, true);
    assert.equal(bag.inv().stacks['s-bow'].equipped, null);
});

test('a move to Left at a place puts the whole stack down there; a move to carried picks it up again', () => {
    const bag = bagHarness(standardInventory());
    assert.equal(bag.run({ moves: [{ stack: 's-arrows', to: 'left', place: 'Stray Oar' }] }).ok, true);
    assert.equal(bag.inv().stacks['s-arrows'].place, 'Stray Oar');
    assert.equal(bag.run({ moves: [{ stack: 's-arrows', to: 'carried', container: '' }] }).ok, true);
    assert.equal(bag.inv().stacks['s-arrows'].place, undefined);
});

test('giving needs one item and someone to give it to; both refusals leave the Save undone', () => {
    const bag = bagHarness(standardInventory());
    const before = JSON.stringify(bag.inv());
    assert.equal(bag.run({ moves: [{ stack: 's-rope', to: 'give', person: 'sai' }] }).ok, false, 'two ropes: one at a time');
    assert.equal(bag.run({ moves: [{ stack: 's-lantern', to: 'give', person: 'nobody' }] }).ok, false, 'no one by that name');
    assert.equal(JSON.stringify(bag.inv()), before);
});

test('a Save with nothing in it changes nothing and says so', () => {
    const bag = bagHarness(standardInventory());
    const result = bag.run({});
    assert.equal(result.ok, true);
    assert.equal(result.result.summary, 'Nothing in the Bag changes.');
});

test('a bad payload is refused before anything runs', () => {
    const bag = bagHarness(standardInventory());
    assert.equal(bag.run({ moves: [{ stack: 's-rope', to: 'nowhere' }] }).ok, false);
    assert.equal(bag.run({ moves: [{ stack: 's-rope', to: 'worn' }, { stack: 's-rope', to: 'worn' }] }).ok, false, 'one move per item');
});

test('an item picked up from a place goes straight into a container of yours', () => {
    const inv = standardInventory();
    inv.stacks['s-arrows'].place = 'Stray Oar';
    const bag = bagHarness(inv);
    assert.equal(bag.run({ moves: [{ stack: 's-arrows', to: 'carried', container: 's-quiver', from: 'Stray Oar' }] }).ok, true);
    const picked = Object.values(bag.inv().stacks).find(item => bag.inv().defs[item.def].name === 'Arrows');
    assert.equal(picked.place, undefined);
    assert.equal(picked.in, 's-quiver');
});
