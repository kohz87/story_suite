// The Bag row: name, quantity and description, with the condition only when the item is worn down.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagRow } from '../../../modules/inventory/bag-row.js';

test('bagRow gives the stack, name, quantity and description', () => {
    assert.deepEqual(bagRow({ stack: 's1', name: 'Rope', qty: 2, desc: 'hemp rope', kind: 'goods' }), { stack: 's1', name: 'Rope', qty: 2, desc: 'hemp rope' });
});

test('bagRow gives an empty description when the item has none, and the condition only when it is a number', () => {
    assert.deepEqual(bagRow({ stack: 's2', name: 'Ax', qty: 1 }), { stack: 's2', name: 'Ax', qty: 1, desc: '' });
    assert.equal(bagRow({ stack: 's3', name: 'Bow', qty: 1, desc: '', cond: 40 }).cond, 40);
    assert.equal('cond' in bagRow({ stack: 's3', name: 'Bow', qty: 1, desc: '' }), false);
});
