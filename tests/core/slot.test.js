import test from 'node:test';
import assert from 'node:assert/strict';
import { slotIn, slotValue, toSlot } from '../../core/slot.js';

test('a slot holds one record as a one-entry list and reads it back', () => {
    assert.deepEqual(toSlot({ a: 1 }), [{ a: 1 }]);
    assert.equal(toSlot('text'), null);
    assert.deepEqual(slotValue([{ a: 1 }]), { a: 1 });
    assert.deepEqual(slotValue({ a: 1 }), { a: 1 }, 'an older bare record reads the same');
    assert.equal(slotValue([]), null);
    assert.equal(slotValue(null), null);
});

test('slotIn makes an older bare record a slot before a change in place', () => {
    const holder = { last: { n: 1 } };
    const inside = slotIn(holder, 'last');
    assert.deepEqual(holder.last, [{ n: 1 }]);
    inside.n = 2;
    assert.deepEqual(slotValue(holder.last), { n: 2 });
});

test('slotIn is null for an empty slot and leaves the holder alone', () => {
    const holder = { last: null };
    assert.equal(slotIn(holder, 'last'), null);
    assert.equal(holder.last, null);
    assert.equal(slotIn(undefined, 'last'), null);
});
