// Containers nest up to MAX_NEST deep; a container cannot go inside what it holds; depth and contents read the `in` chain.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_NEST, containedIn, depthOf, nestCheck } from '../../../modules/inventory/container-nest.js';

const stack = (id, extra = {}) => ({ id, def: `story/${id}`, qty: 1, owner: 'party', equipped: null, note: '', ...extra });
const inv = (...stacks) => ({ defs: {}, stacks: Object.fromEntries(stacks.map(s => [s.id, s])) });

test('MAX_NEST is two levels of containers', () => {
    assert.equal(MAX_NEST, 2);
});

test('depthOf counts the containers a stack sits inside', () => {
    const state = inv(stack('pack'), stack('quiver', { in: 'pack' }), stack('arrows', { in: 'quiver' }));
    assert.equal(depthOf(state, 'pack'), 0);
    assert.equal(depthOf(state, 'quiver'), 1);
    assert.equal(depthOf(state, 'arrows'), 2);
    assert.equal(depthOf(state, 'missing'), 0);
});

test('depthOf stops at a loop in the in chain', () => {
    const state = inv(stack('a', { in: 'b' }), stack('b', { in: 'a' }));
    assert.equal(depthOf(state, 'a'), 0, 'a chain that comes back round is no container: both are loose');
});

test('containedIn lists the stacks held directly, sorted', () => {
    const state = inv(stack('pack'), stack('pouch', { in: 'pack' }), stack('quiver', { in: 'pack' }), stack('arrows', { in: 'quiver' }));
    assert.deepEqual(containedIn(state, 'pack'), ['pouch', 'quiver']);
    assert.deepEqual(containedIn(state, 'quiver'), ['arrows']);
    assert.deepEqual(containedIn(state, 'arrows'), []);
});

test('nestCheck allows a stack two containers deep and refuses a third level', () => {
    const state = inv(stack('pack'), stack('quiver', { in: 'pack' }), stack('arrows'), stack('pouch'), stack('stone'));
    assert.deepEqual(nestCheck(state, 'arrows', 'quiver'), { ok: true });
    assert.equal(nestCheck(state, 'pouch', 'pack').ok, true);
    const deep = inv(stack('pack'), stack('quiver', { in: 'pack' }), stack('arrows', { in: 'quiver' }), stack('stone'));
    const refused = nestCheck(deep, 'stone', 'arrows');
    assert.equal(refused.ok, false);
    assert.match(refused.reason, /at most 2 containers deep/);
});

test('nestCheck counts what the stack holds: a container with a level below cannot go one level deeper', () => {
    const state = inv(stack('pack'), stack('quiver', { in: 'pack' }), stack('arrows', { in: 'quiver' }), stack('chest'), stack('gem', { in: 'chest' }));
    // chest holds gem (one level below), so inside the quiver it would sit at depth 2 with gem at 3: refused
    assert.equal(nestCheck(state, 'chest', 'quiver').ok, false);
    // inside the pack it sits at depth 1, with gem at 2: allowed
    assert.equal(nestCheck(state, 'chest', 'pack').ok, true);
});

test('nestCheck refuses a container put inside what it holds, itself, and missing stacks', () => {
    const state = inv(stack('pack'), stack('quiver', { in: 'pack' }));
    assert.match(nestCheck(state, 'pack', 'quiver').reason, /inside what it holds/);
    assert.match(nestCheck(state, 'pack', 'pack').reason, /inside what it holds/);
    assert.match(nestCheck(state, 'quiver', 'ghost').reason, /not carried/);
    assert.match(nestCheck(state, 'ghost', 'pack').reason, /not carried/);
});
