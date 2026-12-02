// The reader's edits of containers in the Bag (H10): rename (a shared or pack item gets its own copy), and remove (what is in it goes Carried,
// a container nested in it keeps what it holds). Making one is in bag-edit-command.test.js (it needs the item rules).
import test from 'node:test';
import assert from 'node:assert/strict';
import { renameContainer, removeContainer } from '../../../modules/inventory/bag-containers-edit.js';
import { plainCtx, inventoryOf, def, stack } from './bag-edit.helpers.js';

const bagOf = () => inventoryOf({
    defs: [def('story/pack', 'Pack', { stack: false }), def('story/quiver', 'Quiver', { stack: false }), def('story/arrows', 'Arrows')],
    stacks: [stack('s-pack', 'story/pack', 1), stack('s-quiver', 'story/quiver', 1, { in: 's-pack' }), stack('s-arrows', 'story/arrows', 12, { in: 's-quiver' })],
});

test('renaming a container renames its item, and the Bag shows the new name', () => {
    const inv = bagOf();
    assert.equal(renameContainer(plainCtx(), inv, 's-pack', 'Rucksack'), 's-pack');
    assert.equal(inv.defs['story/pack'].name, 'Rucksack');
    assert.equal(inv.aliases.rucksack, 'story/pack');
    assert.equal(inv.aliases.pack, undefined);
});

test('renaming a shared container gives its stack a copy of the item with the new name, and the others keep the old one', () => {
    const inv = bagOf();
    inv.stacks['s-other'] = stack('s-other', 'story/pack', 1);
    renameContainer(plainCtx(), inv, 's-pack', 'Rucksack');
    assert.equal(inv.stacks['s-pack'].def, 'story/rucksack');
    assert.equal(inv.defs['story/pack'].name, 'Pack');
    assert.equal(inv.defs['story/rucksack'].name, 'Rucksack');
    assert.equal(inv.defs['story/rucksack'].stack, false, 'the copy keeps the item\'s other fields');
});

test('a name another item has is refused, and an empty name too', () => {
    const inv = bagOf();
    assert.throws(() => renameContainer(plainCtx(), inv, 's-pack', 'Arrows'), error => error.code === 'REFUSED');
    assert.throws(() => renameContainer(plainCtx(), inv, 's-pack', '  '), error => error.code === 'INVALID');
    assert.equal(inv.defs['story/pack'].name, 'Pack');
});

test('removing a container takes it out of the Bag and carries what is in it loose; what is in a container nested in it stays in that one', () => {
    const inv = bagOf();
    assert.equal(removeContainer(plainCtx(), inv, 's-pack'), 's-pack');
    assert.equal(inv.stacks['s-pack'], undefined);
    assert.equal(inv.stacks['s-quiver'].in, undefined, 'the nested quiver is loose');
    assert.equal(inv.stacks['s-arrows'].in, 's-quiver', 'the arrows are still in the quiver');
});

test('an item left at a place, or bound to someone, is not removed', () => {
    const inv = bagOf();
    inv.stacks['s-pack'].place = 'Stray Oar';
    assert.throws(() => removeContainer(plainCtx(), inv, 's-pack'), error => error.code === 'REFUSED');
    assert.ok(inv.stacks['s-pack']);
});
