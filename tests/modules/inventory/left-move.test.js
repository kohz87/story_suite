// Putting things down at a place and picking them up again: the count leaves the stack, the place keeps it, and a pick-up takes what is there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { leftAt, leftStacks, pickUpAt } from '../../../modules/inventory/left-move.js';

// (a seeded stream: the stack IDs are the same every run)
const ctx = () => { let n = 0; return { rng: () => ((n += 0.37) % 1) }; };
const inv = () => ({
    defs: { 'story/blanket': { id: 'story/blanket', name: 'Wool blanket', stack: true } },
    stacks: { s1: { id: 's1', def: 'story/blanket', qty: 3, owner: 'party', equipped: null, note: '', from: '' } },
});

test('leftAt takes the count off the stack and keeps it at the place', () => {
    const state = inv();
    leftAt(ctx(), state, state.stacks.s1, 2, 'the Stray Oar');
    assert.equal(state.stacks.s1.qty, 1);
    const left = leftStacks(state, 'the Stray Oar');
    assert.equal(left.length, 1);
    assert.equal(left[0].qty, 2);
    assert.equal(left[0].def, 'story/blanket');
});

test('leftAt removes a stack that reaches 0 and merges into what is already left there', () => {
    const state = inv();
    leftAt(ctx(), state, state.stacks.s1, 1, 'Bluewatch');
    leftAt(ctx(), state, state.stacks.s1, 2, 'Bluewatch');
    assert.equal(state.stacks.s1, undefined);
    const left = leftStacks(state, 'Bluewatch');
    assert.equal(left.length, 1);
    assert.equal(left[0].qty, 3);
});

test('pickUpAt takes what is left at the place, up to the count asked, and reports what there was', () => {
    const state = inv();
    leftAt(ctx(), state, state.stacks.s1, 2, 'the Stray Oar');
    assert.deepEqual(pickUpAt(state, 'the Stray Oar', 'story/blanket', 1), { taken: 1, have: 2 });
    assert.equal(leftStacks(state, 'the Stray Oar')[0].qty, 1);
    assert.deepEqual(pickUpAt(state, 'the Stray Oar', 'story/blanket', 5), { taken: 1, have: 1 });
    assert.deepEqual(leftStacks(state, 'the Stray Oar'), []);
});

test('pickUpAt takes nothing from another place or of another def', () => {
    const state = inv();
    leftAt(ctx(), state, state.stacks.s1, 2, 'the Stray Oar');
    assert.deepEqual(pickUpAt(state, 'Bluewatch', 'story/blanket', 2), { taken: 0, have: 0 });
    assert.deepEqual(pickUpAt(state, 'the Stray Oar', 'story/rope', 2), { taken: 0, have: 0 });
    assert.equal(leftStacks(state, 'the Stray Oar')[0].qty, 2);
});
