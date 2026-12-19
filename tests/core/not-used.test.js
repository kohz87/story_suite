// The not-used receipt: a Problems row with kind 'notUsed', its plain message, and the per-reply list read back from the same rows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { asNotUsed, notUsedRow, notUsedOf, rereadReceipts } from '../../core/turn/not-used.js';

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
});

test('a long line is cut to 300 characters and an empty reason is told plainly', () => {
    const row = notUsedRow('inventory', 0, `+ item ${'n'.repeat(400)}`, '');
    assert.equal(row.line.length, 300);
    assert.match(row.reason, /not understood/);
    assert.equal(notUsedRow('scene', 1, null, 'x').line, '');
});

test('asNotUsed marks a row that words its own message, and leaves its code and message as they were', () => {
    const row = { module: 'time', code: 'FAILED', index: 0, line: '! time soon', message: '"! time soon" was not used: the time is not read.' };
    assert.deepEqual(asNotUsed(row, 'the time is not read.'), { ...row, kind: 'notUsed', reason: 'the time is not read' });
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

test('rows of another swipe are left out, and a stored Re-read retires the earlier receipts while the rows stay', () => {
    const rows = [{ ...notUsedRow('inventory', 1, 'a', 'b'), sid: 'sw_one' }, { ...notUsedRow('inventory', 1, 'c', 'd'), sid: 'sw_two' }];
    assert.deepEqual(notUsedOf(rows, 1, 'sw_two').map(row => row.line), ['c']);
    const settle = rereadReceipts(rows, 1, 'sw_two');
    rows.push({ ...notUsedRow('inventory', 1, 'again', 'd'), sid: 'sw_two' });
    assert.equal(settle(true), true);
    assert.equal(settle(false), false, 'told once');
    assert.deepEqual([notUsedOf(rows, 1, 'sw_two').map(row => row.line), notUsedOf(rows, 1, 'sw_one').map(row => row.line), rows.length], [['again'], ['a'], 3]);
});

test('a Re-read that stored nothing keeps the earlier receipts; the record ID finds a row whose stored number is stale', () => {
    const rows = [{ ...notUsedRow('inventory', 4, 'old', 'b'), sid: 'sw_one' }];
    // (an earlier message was deleted: the reply is now at 3, the stored row still says 4)
    assert.deepEqual(notUsedOf(rows, 3, 'sw_one').map(row => row.line), ['old']);
    const settle = rereadReceipts(rows, 3, 'sw_one');
    rows.push({ ...notUsedRow('inventory', 3, 'new', 'b'), sid: 'sw_one' });
    settle(false);
    assert.deepEqual(notUsedOf(rows, 3, 'sw_one').map(row => row.line), ['old']);
});

test('a stored Re-read that writes the same line again with the same reason lists it once: the earlier row goes', () => {
    const rows = [{ ...notUsedRow('people', 5, '~ tie Noll | with: You | tag: -mentor', 'a tie with you takes no drop'), sid: 'sw_one' }, { ...notUsedRow('people', 5, 'other', 'b'), sid: 'sw_one' }];
    for (let read = 0; read < 3; read += 1) {
        const settle = rereadReceipts(rows, 5, 'sw_one');
        rows.push({ ...notUsedRow('people', 5, '~ tie Noll | with: You | tag: -mentor', 'a tie with you takes no drop'), sid: 'sw_one' });
        settle(true);
    }
    assert.deepEqual(rows.map(row => [row.line, row.kind ?? null]), [['other', null], ['~ tie Noll | with: You | tag: -mentor', 'notUsed']], 'one row for the line, the newest; a line this read did not write again stays as a retired row');
});

test('a stored Re-read whose earlier row has left the list (trimmed, cleared) removes nothing else', () => {
    const old = { ...notUsedRow('people', 5, 'same', 'r'), sid: 'sw_one' };
    const rows = [old];
    const settle = rereadReceipts(rows, 5, 'sw_one');
    rows.splice(0, 1);   // (the oldest row trimmed away before the Re-read settles)
    const fresh = { ...notUsedRow('people', 5, 'same', 'r'), sid: 'sw_one' };
    rows.push(fresh);
    settle(true);
    assert.deepEqual(rows, [fresh]);
});
