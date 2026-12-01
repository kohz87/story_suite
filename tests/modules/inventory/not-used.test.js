// The not-used receipt: a Problems row with kind 'notUsed', its plain message, and the per-reply list read back from the same rows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NOT_USED_KIND, notUsedRow, isNotUsed, notUsedOf } from '../../../modules/inventory/not-used.js';

test('notUsedRow builds a Problems row for the reply with its plain reason', () => {
    const row = notUsedRow('inventory', 3, '+ item Rope | qty: a few', 'the quantity "a few" is not a number.');
    assert.deepEqual(row, {
        module: 'inventory',
        code: 'NOT_USED',
        kind: 'notUsed',
        index: 3,
        line: '+ item Rope | qty: a few',
        reason: 'the quantity "a few" is not a number',
        message: '"+ item Rope | qty: a few" was not used: the quantity "a few" is not a number.',
    });
    assert.equal(NOT_USED_KIND, 'notUsed');
});

test('a long line is cut to 300 characters and an empty reason is told plainly', () => {
    const row = notUsedRow('inventory', 0, `+ item ${'n'.repeat(400)}`, '');
    assert.equal(row.line.length, 300);
    assert.match(row.reason, /not understood/);
    assert.equal(notUsedRow('scene', 1, null, 'x').line, '');
});

test('isNotUsed tells the receipt from other Problems rows', () => {
    assert.equal(isNotUsed(notUsedRow('inventory', 0, 'a', 'b')), true);
    assert.equal(isNotUsed({ module: 'inventory', code: 'FAILED', index: 0 }), false);
    assert.equal(isNotUsed(null), false);
});

test('notUsedOf lists one reply\'s not-used lines in the order written, leaving other replies and other rows out', () => {
    const rows = [
        notUsedRow('inventory', 2, '+ item Rope | qty: a few', 'the quantity "a few" is not a number'),
        { module: 'time', code: 'PROBLEM', index: 2, message: 'a time problem' },
        notUsedRow('inventory', 5, '+ item Lamp', 'it has no item name'),
        notUsedRow('time', 2, '! time soon', 'the time is not read'),
    ];
    assert.deepEqual(notUsedOf(rows, 2), [
        { line: '+ item Rope | qty: a few', reason: 'the quantity "a few" is not a number', moduleId: 'inventory' },
        { line: '! time soon', reason: 'the time is not read', moduleId: 'time' },
    ]);
    assert.deepEqual(notUsedOf(rows, 9), []);
    assert.deepEqual(notUsedOf(null, 0), []);
});
