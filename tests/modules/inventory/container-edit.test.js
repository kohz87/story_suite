// The Bag Edit of where an item sits: put into a carried container (within the two-level limit), or taken out when blank.
import test from 'node:test';
import assert from 'node:assert/strict';
import { containerEdit } from '../../../modules/inventory/edit-parts/container-edit.js';

const ctx = { fail: (code, message) => { throw Object.assign(new Error(message), { code }); } };
const stack = (id, extra = {}) => ({ id, def: `story/${id}`, qty: 1, owner: 'party', equipped: null, note: '', ...extra });
const inv = () => ({ defs: {}, stacks: { pack: stack('pack'), quiver: stack('quiver', { in: 'pack' }), arrows: stack('arrows', { in: 'quiver' }), rope: stack('rope') } });

test('a carried stack goes into a carried container', () => {
    const state = inv();
    containerEdit(ctx, state, state.stacks.rope, { container: 'pack' });
    assert.equal(state.stacks.rope.in, 'pack');
});

test('a blank container takes the stack out', () => {
    const state = inv();
    containerEdit(ctx, state, state.stacks.quiver, { container: '' });
    assert.equal('in' in state.stacks.quiver, false);
});

test('a stack that would sit a third level deep is refused, and nothing changes', () => {
    const state = inv();
    state.stacks.stone = stack('stone');
    assert.throws(() => containerEdit(ctx, state, state.stacks.stone, { container: 'arrows' }), error => error.code === 'REFUSED' && /at most 2/.test(error.message));
    assert.equal('in' in state.stacks.stone, false);
});

test('a payload without a container key changes nothing', () => {
    const state = inv();
    containerEdit(ctx, state, state.stacks.rope, {});
    assert.equal('in' in state.stacks.rope, false);
});
