// The Bag query's three groups together: Carried, Equipment and Left at, each row with name, quantity and description.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagGroups } from '../../../modules/inventory/bag-groups.js';

const item = (stack, extra = {}) => ({ stack, name: stack, kind: 'goods', qty: 1, desc: '', equipped: null, in: null, place: null, ...extra });

test('bagGroups splits the items into Carried, Equipment and Left at', () => {
    const rows = [
        item('rope', { desc: 'hemp rope' }),
        item('pack', { kind: 'pack' }),
        item('arrows', { in: 'pack', kind: 'ammo', qty: 12 }),
        item('sword', { kind: 'equipment', equipped: 'weapon', owner: 'party' }),
        item('blanket', { place: 'the Stray Oar', qty: 2 }),
    ];
    const groups = bagGroups(rows, [{ id: 'sai', name: 'Sai', keepsakes: [{ name: 'Yew bow', description: 'rare' }] }]);
    assert.equal(groups.carried[0].type, 'container');
    assert.equal(groups.carried[0].row.stack, 'pack');
    assert.deepEqual(groups.carried[0].groups[0].rows.map(entry => [entry.name, entry.qty]), [['arrows', 12]]);
    assert.deepEqual(groups.carried.filter(group => group.type === 'path').map(group => group.name), ['Goods']);
    assert.deepEqual(groups.carried.find(group => group.name === 'Goods').rows, [{ stack: 'rope', name: 'rope', qty: 1, desc: 'hemp rope' }]);
    assert.deepEqual(groups.equipment.map(group => group.id), ['you', 'sai']);
    assert.deepEqual(groups.equipment[0].items, [{ stack: 'sword', name: 'sword', qty: 1, desc: '' }]);
    assert.deepEqual(groups.left, [{ place: 'the Stray Oar', items: [{ stack: 'blanket', name: 'blanket', qty: 2, desc: '' }] }]);
});

test('bagGroups with no rows gives three empty groups, You still shown', () => {
    assert.deepEqual(bagGroups([]), { carried: [], equipment: [{ id: 'you', name: 'You', items: [] }], left: [] });
});
