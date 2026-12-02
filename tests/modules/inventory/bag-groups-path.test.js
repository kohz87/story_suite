// The Bag's Carried group by category path (H17): items with a path of their own sit in folds up to three levels; the others under their kind.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagGroups } from '../../../modules/inventory/bag-groups.js';
import { standardInventory } from './bag-edit.helpers.js';

const row = (stack, def, kind = 'goods') => ({ stack, def, name: stack, kind, qty: 1, desc: '', equipped: null, in: null, place: null });

test('an item with a path is under its levels; one without is under its kind; an empty group is not made', () => {
    const inv = standardInventory();
    inv.defs['story/arrows'].path = ['Gear', 'Weapons', 'Bows'];
    inv.defs['story/rope'].path = ['Gear'];
    const rows = [row('s-arrows', 'story/arrows'), row('s-rope', 'story/rope'), row('s-lantern', 'story/lantern')];
    const carried = bagGroups(rows, [], inv).carried;
    assert.deepEqual(carried.map(node => node.name), ['Gear', 'Goods']);
    const gear = carried.find(node => node.name === 'Gear');
    assert.deepEqual(gear.rows.map(entry => entry.stack), ['s-rope']);
    assert.deepEqual(gear.groups[0].groups[0].rows.map(entry => entry.stack), ['s-arrows']);
    assert.deepEqual([gear.groups[0].name, gear.groups[0].groups[0].name], ['Weapons', 'Bows']);
});
