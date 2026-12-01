// The shared "not used" record (core/notused/record.js): the sentence and the clipping.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { NOT_USED, notUsedData } from '../../../core/notused/record.js';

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
