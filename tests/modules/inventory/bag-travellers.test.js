// The Bag's Equipment people narrowed to the travellers: only the people with the reader (away ones included) keep their keepsakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { travellersOnly } from '../../../modules/inventory/bag-travellers.js';
import { bagGroups } from '../../../modules/inventory/bag-groups.js';

const people = [
    { id: 'npc_sai', name: 'Sai', keepsakes: [{ name: 'Yew bow', description: 'fine' }] },
    { id: 'npc_clerk', name: 'Ledger clerk', keepsakes: [{ name: 'Brass key', description: '' }] },
    { id: 'npc_ys', name: 'Ys', keepsakes: [{ name: 'Wool cloak', description: 'warm' }] },
    { id: 'npc_mara', name: 'Mara', keepsakes: [] },
];

test('only the travelling people keep their place, in the order of the people list', () => {
    const members = [{ id: 'npc_ys', name: 'Ys' }, { id: 'npc_sai', name: 'Sai' }];
    assert.deepEqual(travellersOnly(people, members).map(person => person.id), ['npc_sai', 'npc_ys']);
});

test('a non-traveller is dropped even with keepsakes, and a traveller with none is still a traveller here', () => {
    assert.deepEqual(travellersOnly(people, [{ id: 'npc_mara', name: 'Mara' }]).map(person => person.id), ['npc_mara']);
    assert.deepEqual(travellersOnly(people, [{ id: 'npc_clerk', name: 'Ledger clerk' }]).map(person => person.name), ['Ledger clerk']);
});

test('nobody travelling gives an empty list; the keepsake lists are not changed', () => {
    assert.deepEqual(travellersOnly(people, []), []);
    assert.deepEqual(travellersOnly(people, null), []);
    assert.equal(people[0].keepsakes.length, 1);
});

test('a missing people list, or a roster member with no id, gives nothing extra', () => {
    assert.deepEqual(travellersOnly(undefined, [{ id: 'npc_sai', name: 'Sai' }]), []);
    assert.deepEqual(travellersOnly(people, [{ name: 'No id' }, null]), []);
});

test('the Bag groups show You and the travellers only, with away companions included in the roster', () => {
    const companions = travellersOnly(people, [{ id: 'npc_sai', name: 'Sai' }, { id: 'npc_ys', name: 'Ys' }]);
    const groups = bagGroups([{ stack: 'sword', name: 'sword', kind: 'equipment', qty: 1, desc: '', equipped: 'weapon', in: null, place: null, owner: 'party' }], companions);
    assert.deepEqual(groups.equipment.map(group => group.id), ['you', 'npc_sai', 'npc_ys']);
    assert.equal(groups.equipment.some(group => group.id === 'npc_clerk'), false);
});
