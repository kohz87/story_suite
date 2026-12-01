import test from 'node:test';
import assert from 'node:assert/strict';
import { BANDS, bandOf } from '../../../modules/checks/band.js';

test('the four bands, and the total against the difficulty decides them', () => {
    assert.deepEqual(BANDS, ['great', 'success', 'at a cost', 'failure']);
    assert.equal(bandOf({ die: 12, total: 15, dc: 15 }), 'success', 'a tie with the difficulty succeeds');
    assert.equal(bandOf({ die: 12, total: 20, dc: 15 }), 'success');
    assert.equal(bandOf({ die: 14, total: 13, dc: 15 }), 'at a cost', 'two below is at a cost');
    assert.equal(bandOf({ die: 14, total: 14, dc: 15 }), 'at a cost', 'one below is at a cost');
    assert.equal(bandOf({ die: 12, total: 12, dc: 15 }), 'failure', 'three below is a failure');
});

test('a natural 20 that meets the difficulty is great; a natural 1 always fails', () => {
    assert.equal(bandOf({ die: 20, total: 24, dc: 15 }), 'great');
    assert.equal(bandOf({ die: 20, total: 15, dc: 15 }), 'great');
    assert.equal(bandOf({ die: 20, total: 12, dc: 15 }), 'failure', 'a 20 three below is banded by the total alone');
    assert.equal(bandOf({ die: 1, total: 18, dc: 15 }), 'failure', 'a natural 1 fails even when the modifiers would meet it');
});
