// The Bag's categories (H10): the default kind groups, the reader's order and names, and the category of an item.
import test from 'node:test';
import assert from 'node:assert/strict';
import { categoryList, categoryOf, CATEGORY_NAMES } from '../../../modules/inventory/bag-categories.js';
import { def } from './bag-edit.helpers.js';

test('with no reader edit the Bag lists the kind groups in the default order, under their default names', () => {
    const list = categoryList({});
    assert.deepEqual(list.map(row => row.id), ['quest', 'equipment', 'consumable', 'supply', 'material', 'goods']);
    assert.deepEqual(list.map(row => row.name), ['Quest', 'Gear', 'Food', 'Supplies', 'Materials', 'Goods']);
    assert.ok(list.every(row => row.custom === false));
    assert.equal(CATEGORY_NAMES.consumable, 'Food');
});

test('money is not a category, and a kind group is never custom', () => {
    assert.equal(categoryList({}).some(row => row.id === 'money'), false);
});

test('the reader\'s order comes first, then the rest in default order; a renamed kind keeps its ID', () => {
    const inv = { groups: { order: ['goods', 'supply'], names: { goods: 'Odds and ends' } } };
    const list = categoryList(inv);
    assert.deepEqual(list.map(row => row.id).slice(0, 3), ['goods', 'supply', 'quest']);
    assert.equal(list[0].name, 'Odds and ends');
    assert.equal(list[0].custom, false);
});

test('a category the reader made is custom, listed after the kind groups in its order, and an unknown ID in the order is dropped', () => {
    const inv = { groups: { order: ['grp-herbs', 'nope'], names: { 'grp-herbs': 'Herbs' } } };
    const list = categoryList(inv);
    assert.equal(list[0].id, 'grp-herbs');
    assert.deepEqual([list[0].name, list[0].custom], ['Herbs', true]);
    assert.equal(list.some(row => row.id === 'nope'), false);
});

test('an item is in its own category, or the category the reader gave it when that is a listed one', () => {
    const inv = { groups: { names: { 'grp-herbs': 'Herbs' } } };
    assert.equal(categoryOf(inv, def('story/rope', 'Rope', { kind: 'goods' })), 'goods');
    assert.equal(categoryOf(inv, def('story/rope', 'Rope', { kind: 'goods', group: 'grp-herbs' })), 'grp-herbs');
    assert.equal(categoryOf(inv, def('story/rope', 'Rope', { kind: 'goods', group: 'gone' })), 'goods', 'a group that no longer exists is ignored');
    assert.equal(categoryOf({}, def('story/coin', 'Coin', { kind: 'money' })), null);
});

test('the kind is never changed by the category: a reader group does not alter def.kind', () => {
    const item = def('story/rope', 'Rope', { kind: 'goods', group: 'grp-herbs' });
    categoryOf({ groups: { names: { 'grp-herbs': 'Herbs' } } }, item);
    assert.equal(item.kind, 'goods');
});
