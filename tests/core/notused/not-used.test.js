// The shared "not used" record (core/notused/record.js) and its reader (core/notused/read.js): the sentence, the clipping, and which
// receipts of a reply it reads.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { NOT_USED, notUsedData } from '../../../core/notused/record.js';
import { notUsedOf } from '../../../core/notused/read.js';

test('notUsedData gives { notUsed: { line, reason } } with the reason as one sentence', () => {
    assert.equal(NOT_USED, 'notUsed');
    assert.deepEqual(notUsedData('! time +453d', 'the longest jump is 30 days'), { notUsed: { line: '! time +453d', reason: 'the longest jump is 30 days.' } });
    assert.deepEqual(notUsedData('! time +1d', 'Pick a time.'), { notUsed: { line: '! time +1d', reason: 'Pick a time.' } }, 'a sentence that already ends keeps its mark');
    assert.equal(notUsedData('x', '').notUsed.reason, 'It was not used.');
    assert.equal(notUsedData('x', undefined).notUsed.reason, 'It was not used.');
});

test('notUsedData flattens whitespace and clips the line and the reason', () => {
    const out = notUsedData('  ~ time\n   June   3 ', 'word '.repeat(100));
    assert.equal(out.notUsed.line, '~ time June 3');
    assert.ok(out.notUsed.reason.length <= 242, String(out.notUsed.reason.length));
    assert.ok(out.notUsed.reason.endsWith('.'));
    assert.equal(notUsedData('l'.repeat(500), 'r').notUsed.line.length, 160);
});

test('notUsedOf reads the records of one reply in order and skips receipts without one', () => {
    const receipts = [
        { type: 'capture.time', module: 'story-director', summary: 'Story time: 6 pm.', data: { minutes: 1080, ...notUsedData('! time +453d', 'the longest jump is 30 days') } },
        { type: 'director.clock', module: 'story-director', data: { minutes: 5 } },
        { type: 'x', module: 'other', data: { notUsed: { line: 'a', reason: '' } } },
        { type: 'y', data: { notUsed: 'nope' } },
        { type: 'z', module: 'inventory', data: { notUsed: { line: '+ item', reason: 'Unknown item.' } } },
        { type: 'w' },
        null,
    ];
    assert.deepEqual(notUsedOf(receipts), [
        { module: 'story-director', line: '! time +453d', reason: 'the longest jump is 30 days.' },
        { module: 'inventory', line: '+ item', reason: 'Unknown item.' },
    ]);
    assert.deepEqual(notUsedOf(undefined), []);
    assert.deepEqual(notUsedOf([{ data: { notUsed: { line: 'a', reason: 'b' } } }]), [{ module: '', line: 'a', reason: 'b' }]);
});
