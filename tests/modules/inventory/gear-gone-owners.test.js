// Who still holds things but is no longer in the party (gear/views-parts/gone.js): their Bag rows carry their name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { goneOwners } from '../../../modules/inventory/gear/views-parts/gone.js';

const state = { domains: { party: { actors: { ac_domain001: { name: 'Held' } } } } };
const stacks = ['party', 'ac_pc000001', 'ac_listed001', 'ac_domain001', 'ac_gone00001'].map(owner => ({ owner }));
const roster = { members: [{ id: 'ac_listed001', name: 'Ren' }], pc: 'ac_pc000001' };

test('only a holder the roster and the party domain do not hold has left; their name is the caller\'s, else "Someone who left"', () => {
    assert.deepEqual([...goneOwners(state, stacks, roster, () => 'Mara')], [['ac_gone00001', 'Mara']]);
    assert.deepEqual([...goneOwners(state, stacks, roster, () => '')], [['ac_gone00001', 'Someone who left']]);
});

test('with no roster answering nobody has left', () => {
    assert.equal(goneOwners(state, stacks, null, () => 'Mara').size, 0);
});
