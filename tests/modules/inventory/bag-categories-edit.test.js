// The reader's edits of the Bag's categories (H10): rename, make, order and an item's category. Each refusal changes nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { renameCategory, addCategory, orderCategories, setCategory } from '../../../modules/inventory/bag-categories-edit.js';
import { categoryList } from '../../../modules/inventory/bag-categories.js';
import { plainCtx, inventoryOf, def, stack } from './bag-edit.helpers.js';

const refused = (fn, code = 'REFUSED') => assert.throws(fn, error => error.code === code);

test('renaming a kind group keeps the kind of every item in it', () => {
    const inv = inventoryOf({ defs: [def('story/rope', 'Rope', { kind: 'goods' })], stacks: [stack('s1', 'story/rope', 1)] });
    assert.equal(renameCategory(plainCtx(), inv, 'goods', 'Odds and ends'), 'Odds and ends');
    assert.equal(categoryList(inv).find(row => row.id === 'goods').name, 'Odds and ends');
    assert.equal(inv.defs['story/rope'].kind, 'goods');
});

test('a category name is 1 to 40 characters and no other category has it, in any letter case', () => {
    const inv = inventoryOf();
    refused(() => renameCategory(plainCtx(), inv, 'goods', '   '), 'INVALID');
    refused(() => renameCategory(plainCtx(), inv, 'goods', 'x'.repeat(41)), 'INVALID');
    refused(() => renameCategory(plainCtx(), inv, 'goods', 'GEAR'));
    assert.equal(inv.groups, undefined, 'a refused rename writes nothing');
});

test('renaming a category that is not there is refused', () => {
    refused(() => renameCategory(plainCtx(), inventoryOf(), 'grp-nothing', 'Tea'), 'NOT_FOUND');
});

test('a new category goes at the end, with an ID from its name, and a taken ID gets a number', () => {
    const inv = inventoryOf();
    const first = addCategory(plainCtx(), inv, 'Herbs & Tea');
    const second = addCategory(plainCtx(), inv, 'Herbs Tea');
    assert.equal(first, 'grp-herbs-tea');
    assert.equal(second, 'grp-herbs-tea-2');
    assert.equal(categoryList(inv).at(-1).id, second);
    assert.equal(categoryList(inv).at(-2).id, first);
});

test('the categories can be put in another order: every one exactly once, or it is refused', () => {
    const inv = inventoryOf();
    const ids = categoryList(inv).map(row => row.id);
    const reversed = [...ids].reverse();
    orderCategories(plainCtx(), inv, reversed);
    assert.deepEqual(categoryList(inv).map(row => row.id), reversed);
    refused(() => orderCategories(plainCtx(), inv, reversed.slice(1)), 'INVALID');
    refused(() => orderCategories(plainCtx(), inv, [...reversed.slice(1), reversed[0].replace(/./, 'x')]), 'INVALID');
    refused(() => orderCategories(plainCtx(), inv, [...reversed.slice(1), reversed[0], reversed[0]]), 'INVALID');
});

test('an item goes in a category; the choice of its own kind (or blank) takes the choice off, and the kind is not touched', () => {
    const inv = inventoryOf({ defs: [def('story/rope', 'Rope', { kind: 'goods' })], stacks: [stack('s1', 'story/rope', 1)] });
    const herbs = addCategory(plainCtx(), inv, 'Herbs');
    setCategory(plainCtx(), inv, 'story/rope', herbs);
    assert.equal(inv.defs['story/rope'].group, herbs);
    setCategory(plainCtx(), inv, 'story/rope', 'goods');
    assert.equal(inv.defs['story/rope'].group, undefined);
    setCategory(plainCtx(), inv, 'story/rope', herbs);
    setCategory(plainCtx(), inv, 'story/rope', '');
    assert.equal(inv.defs['story/rope'].group, undefined);
    assert.equal(inv.defs['story/rope'].kind, 'goods');
});

test('an item into a category that is not there, or an item that is not there, is refused', () => {
    const inv = inventoryOf({ defs: [def('story/rope', 'Rope')] });
    refused(() => setCategory(plainCtx(), inv, 'story/rope', 'grp-nothing'));
    refused(() => setCategory(plainCtx(), inv, 'story/none', 'goods'), 'NOT_FOUND');
});
