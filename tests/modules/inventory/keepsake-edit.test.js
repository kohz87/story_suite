// Giving an item to a companion (one item, room on their list) and taking a keepsake back (condition from its worn word, merged when it can be).
import test from 'node:test';
import assert from 'node:assert/strict';
import { giveAway, takeBack } from '../../../modules/inventory/edit-parts/keepsake-edit.js';

const ctx = { rng: (() => { let n = 0; return () => ((n += 0.37) % 1); })(), fail: (code, message) => { throw Object.assign(new Error(message), { code }); } };
const inv = () => ({
    defs: { 'story/yew-bow': { id: 'story/yew-bow', name: 'Yew bow', kind: 'equipment', rarity: 'rare', stack: false, desc: '' } },
    stacks: { s1: { id: 's1', def: 'story/yew-bow', qty: 1, owner: 'party', equipped: null, note: '', from: '' } },
});

test('giveAway takes the one item out and returns its keepsake', () => {
    const state = inv();
    const { keepsake } = giveAway(ctx, state, state.stacks.s1, []);
    assert.deepEqual(keepsake, { name: 'Yew bow', description: 'rare' });
    assert.equal(state.stacks.s1, undefined);
});

test('giveAway refuses a stack of more than one, and a full list, and changes nothing', () => {
    const state = inv();
    state.stacks.s1.qty = 2;
    assert.throws(() => giveAway(ctx, state, state.stacks.s1, []), error => error.code === 'REFUSED');
    assert.equal(state.stacks.s1.qty, 2);
    const full = inv();
    const twelve = Array.from({ length: 12 }, (_, i) => ({ name: `k${i}`, description: '' }));
    assert.throws(() => giveAway(ctx, full, full.stacks.s1, twelve), error => /as many keepsakes as they can/.test(error.message));
    assert.ok(full.stacks.s1);
});

test('takeBack makes a stack of the keepsake with its worn condition, and returns the list without it', () => {
    const state = inv();
    const keepsakes = [{ name: 'Yew bow', description: 'rare, worn' }, { name: 'Ring', description: '' }];
    const out = takeBack(ctx, state, keepsakes[0], keepsakes);
    assert.equal(state.stacks[out.stack].def, 'story/yew-bow');
    assert.equal(state.stacks[out.stack].cond, 40);
    assert.deepEqual(out.keepsakes, [{ name: 'Ring', description: '' }]);
});

test('takeBack merges into a loose stack of the same def, condition and owner, and makes a new def for an unknown name', () => {
    const state = inv();
    state.defs['story/yew-bow'].stack = true;
    const merged = takeBack(ctx, state, { name: 'Yew bow', description: 'rare' }, [{ name: 'Yew bow', description: 'rare' }]);
    assert.equal(merged.stack, 's1');
    assert.equal(state.stacks.s1.qty, 2);
    const fresh = takeBack(ctx, state, { name: 'Sea Glass', description: 'a pale stone' }, [{ name: 'Sea Glass', description: 'a pale stone' }]);
    assert.equal(state.defs[state.stacks[fresh.stack].def].name, 'Sea Glass');
});

test('takeBack refuses a keepsake the person does not keep', () => {
    const state = inv();
    assert.throws(() => takeBack(ctx, state, { name: 'Ring', description: '' }, []), error => error.code === 'NOT_FOUND');
});
