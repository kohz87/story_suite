import test from 'node:test';
import assert from 'node:assert/strict';
import { receiptCue } from '../../../core/prompt-parts/receipt-cue.js';

test('a receipt tells the narrator its own summary', () => {
    assert.equal(receiptCue({ type: 'check', summary: 'Sai rolled 14 against 15: a failure.' }), 'Sai rolled 14 against 15: a failure.');
});

test('a receipt without a summary tells nothing', () => {
    assert.equal(receiptCue({ type: 'time' }), '');
    assert.equal(receiptCue({ summary: 42 }), '');
    assert.equal(receiptCue(null), '');
    assert.equal(receiptCue(undefined), '');
});
