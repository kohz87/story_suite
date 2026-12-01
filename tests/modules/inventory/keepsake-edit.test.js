// Giving one item away as a person's keepsake: the checks and what leaves the Bag. The whole hand-over and the take-back run through the real
// pipeline in bag-keepsake-flow.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { giveAway, giveRefusal } from '../../../modules/inventory/edit-parts/keepsake-edit.js';

const ctx = () => {
    const calls = [];
    return { calls, call: (type, payload) => calls.push([type, payload]), fail: (code, message) => { throw Object.assign(new Error(message), { code }); } };
};
const inv = () => ({
    defs: { 'story/yew-bow': { id: 'story/yew-bow', name: 'Yew bow', kind: 'equipment', rarity: 'rare', stack: false } },
    stacks: { s1: { id: 's1', def: 'story/yew-bow', qty: 1, owner: 'party', equipped: null, note: '', from: '' } },
});
const sai = (keepsakes = []) => ({ id: 'npc_sai', name: 'Sai', keepsakes });

test('giveAway takes one item out of a stack and writes it as the keepsake', () => {
    const state = inv(), fake = ctx();
    state.stacks.s1.qty = 3;
    assert.deepEqual(giveAway(fake, state, state.stacks.s1, sai()), { name: 'Yew bow', description: 'rare' });
    assert.equal(state.stacks.s1.qty, 2);
    assert.deepEqual(fake.calls, [['people.fields', { id: 'npc_sai', fields: { keepsake: '+ Yew bow — rare' } }]]);
});

test('a full list, or one that holds that name already, refuses and changes nothing', () => {
    const twelve = Array.from({ length: 12 }, (_, i) => ({ name: `k${i}`, description: '' }));
    for (const [list, reason] of [[twelve, /as many keepsakes as they can/], [[{ name: 'yew bow', description: '' }], /already has a keepsake called Yew bow/]]) {
        const state = inv(), fake = ctx();
        assert.match(giveRefusal(sai(list), 'Yew bow'), reason);
        assert.throws(() => giveAway(fake, state, state.stacks.s1, sai(list)), error => error.code === 'REFUSED' && reason.test(error.message));
        assert.equal(state.stacks.s1.qty, 1);
        assert.deepEqual(fake.calls, []);
    }
});
