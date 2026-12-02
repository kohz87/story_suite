// The Bag's folding groups from item paths (H17): groups are the paths' levels (no registry), an item sits at the end of its path, empty groups
// are not made, and the rows with no path stay at the top.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagPathTree } from '../../../modules/inventory/bag-path-tree.js';

test('items sit under their path; each level is one fold; siblings keep their first order', () => {
    const rows = [
        { name: 'Bow', path: ['Gear', 'Weapons', 'Bows'] },
        { name: 'Rope', path: ['Gear'] },
        { name: 'Bread', path: ['Food'] },
        { name: 'Sword', path: ['Gear', 'Weapons'] },
        { name: 'Arrow', path: ['gear', 'weapons', 'bows'] },
    ];
    const tree = bagPathTree(rows);
    assert.deepEqual(tree.items, []);
    assert.deepEqual(tree.groups.map(node => node.name), ['Gear', 'Food']);
    const gear = tree.groups[0];
    assert.deepEqual(gear.items.map(row => row.name), ['Rope']);
    assert.deepEqual(gear.groups.map(node => node.name), ['Weapons']);
    assert.deepEqual(gear.groups[0].items.map(row => row.name), ['Sword']);
    assert.deepEqual(gear.groups[0].groups[0].items.map(row => row.name), ['Bow', 'Arrow']);
    assert.deepEqual(gear.groups[0].groups[0].path, ['Gear', 'Weapons', 'Bows']);
});

test('no items, no groups; a row with no path is a top row', () => {
    assert.deepEqual(bagPathTree([]), { items: [], groups: [] });
    const tree = bagPathTree([{ name: 'Coin', path: [] }]);
    assert.deepEqual(tree.items.map(row => row.name), ['Coin']);
    assert.deepEqual(tree.groups, []);
});
