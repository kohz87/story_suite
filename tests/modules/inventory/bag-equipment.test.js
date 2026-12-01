// The Equipment group: You (your worn gear) and each person who has keepsakes of yours, their keepsakes as NPC State holds them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { equipmentGroups } from '../../../modules/inventory/bag-equipment.js';
import { bagRow } from '../../../modules/inventory/bag-row.js';

test('You lists your worn gear, and a person with no keepsakes is left out', () => {
    const worn = [{ stack: 'w1', name: 'Sword', qty: 1, desc: '', equipped: 'weapon' }];
    const groups = equipmentGroups(worn, [{ id: 'sai', name: 'Sai', keepsakes: [] }], bagRow);
    assert.deepEqual(groups, [{ id: 'you', name: 'You', items: [{ stack: 'w1', name: 'Sword', qty: 1, desc: '' }] }]);
});

test('each person with keepsakes gets a group with them as NPC State holds them', () => {
    const people = [
        { id: 'sai', name: 'Sai', keepsakes: [{ name: 'Yew bow', description: 'rare, worn' }] },
        { id: 'ys', name: 'Ys', keepsakes: [] },
    ];
    const groups = equipmentGroups([], people, bagRow);
    assert.deepEqual(groups.map(group => group.id), ['you', 'sai']);
    assert.deepEqual(groups[1], { id: 'sai', name: 'Sai', keepsakes: [{ name: 'Yew bow', description: 'rare, worn' }] });
});

test('a keepsake with no description reads as an empty one', () => {
    const groups = equipmentGroups([], [{ id: 'sai', name: 'Sai', keepsakes: [{ name: 'Ring' }] }], bagRow);
    assert.deepEqual(groups[1].keepsakes, [{ name: 'Ring', description: '' }]);
});
