// Who still holds things but is no longer in the party (gear/views-parts/gone.js): their Bag rows carry their name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { goneOwners } from '../../../modules/inventory/gear/views-parts/gone.js';

const stacks = ['party', 'npc_listed', 'npc_gone'].map(owner => ({ owner }));
const roster = { members: [{ id: 'npc_listed', name: 'Ren' }] };

test('only a holder the travelling roster does not list has left; their name is the caller\'s, else "Someone who left"', () => {
    assert.deepEqual([...goneOwners(null, stacks, roster, () => 'Mara')], [['npc_gone', 'Mara']]);
    assert.deepEqual([...goneOwners(null, stacks, roster, () => '')], [['npc_gone', 'Someone who left']]);
});

test('with no roster answering nobody has left', () => {
    assert.equal(goneOwners(null, stacks, null, () => 'Mara').size, 0);
});
