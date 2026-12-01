// The reader's own load: their weight against the fixed load plus the travelling mounts; Encumbered at the limit; left and companions' things are out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fitsLoad, ownLoadOf } from '../../../modules/inventory/load-own.js';

const defs = {
    rope: { id: 'rope', name: 'Rope', kind: 'goods', weight: 2 },
    coin: { id: 'coin', name: 'Coin', kind: 'money', weight: 9 },
    blade: { id: 'blade', name: 'Blade', kind: 'equipment', slot: 'weapon', weight: 3 },
};
const stack = (id, extra = {}) => ({ id, def: 'rope', qty: 1, owner: 'party', equipped: null, note: '', ...extra });
const inv = (...stacks) => ({ defs, stacks: Object.fromEntries(stacks.map(s => [s.id, s])) });

test('the load is the reader\'s weight: each stack\'s weight times its count, worn or held alike', () => {
    const state = inv(stack('rope', { qty: 3 }), stack('blade', { def: 'blade', equipped: 'weapon' }));
    const picture = ownLoadOf(state, { fixed: 30 });
    assert.equal(picture.on, true);
    assert.equal(picture.load, 6 + 3);
    assert.equal(picture.capacity, 30);
    assert.equal(picture.encumbered, false);
});

test('money weighs nothing, and a stack with an unknown def is left out', () => {
    const state = inv(stack('coin', { def: 'coin', qty: 50 }), stack('ghost', { def: 'missing', qty: 4 }));
    assert.equal(ownLoadOf(state, { fixed: 30 }).load, 0);
});

test('a companion\'s stack and a stack left at a place are not in the reader\'s load', () => {
    const state = inv(stack('mine'), stack('theirs', { owner: 'sai', qty: 10 }), stack('left', { qty: 10, place: 'Stray Oar' }));
    assert.equal(ownLoadOf(state, { fixed: 30 }).load, 2);
});

test('a stack inside a container still weighs on the load', () => {
    const state = inv(stack('pack', { def: 'blade' }), stack('arrows', { qty: 4, in: 'pack' }));
    assert.equal(ownLoadOf(state, { fixed: 30 }).load, 3 + 8);
});

test('a travelling cart adds to the capacity; a stabled one does not', () => {
    const state = inv(stack('mine'));
    const with_ = ownLoadOf(state, { fixed: 30, rows: [{ name: 'Cart', kind: 'cart', where: '' }], place: 'Ersveil' });
    const away = ownLoadOf(state, { fixed: 30, rows: [{ name: 'Cart', kind: 'cart', where: 'stabled at the mill' }], place: 'Ersveil' });
    assert.equal(with_.capacity, 30 + 60);
    assert.equal(away.capacity, 30);
    assert.equal(with_.animals.length, 1);
});

test('encumbered at the limit and over it, never with nothing carried', () => {
    assert.equal(ownLoadOf(inv(stack('rope', { qty: 15 })), { fixed: 30 }).encumbered, true, 'load 30 of 30 is at the limit');
    assert.equal(ownLoadOf(inv(stack('rope', { qty: 14 })), { fixed: 30 }).encumbered, false);
    assert.equal(ownLoadOf(inv(), { fixed: 1 }).encumbered, false, 'an empty load is never encumbered');
});

test('the fixed setting is held to its bounds', () => {
    assert.equal(ownLoadOf(inv(), { fixed: 0 }).fixed, 1);
    assert.equal(ownLoadOf(inv(), {}).fixed, 30);
});

test('fitsLoad refuses what would go over and always takes nothing', () => {
    const picture = { load: 6, capacity: 10 };
    assert.deepEqual(fitsLoad(picture, 4), { ok: true });
    assert.deepEqual(fitsLoad(picture, 5), { ok: false, message: 'You cannot carry that: 6 of 10 carried.' });
    assert.deepEqual(fitsLoad(picture, 0), { ok: true });
});
