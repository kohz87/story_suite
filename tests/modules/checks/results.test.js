import test from 'node:test';
import assert from 'node:assert/strict';
import { resultRow } from '../../../modules/checks/record.js';
import { recentRows, rowsFor } from '../../../modules/checks/results.js';

const make = (id, evidence, seq, extra = {}) => resultRow({ id, evidence, seq, who: 'Rav', stat: 'CHA', dc: 15, die: 14, mod: 2, total: 16, band: 'success', parts: [], ...extra });

test('a result row keeps who, what, the difficulty, the die, the parts with amounts, the total and the band', () => {
    const row = make('ck_aaaaaaaa', 'rp_00000001', 1, { skill: 'Persuade', difficulty: 'hard', dc: 14,
        parts: [{ source: 'social', ref: null, reason: 'Mira trusts you', amount: 2 }, { source: 'cap', ref: null, reason: 'held', amount: 0 }] });
    assert.deepEqual(row, { id: 'ck_aaaaaaaa', evidence: 'rp_00000001', seq: 1, actor: null, who: 'Rav', skill: 'Persuade', stat: 'CHA', difficulty: 'hard', dc: 14,
        die: 14, parts: [{ reason: 'Mira trusts you', amount: 2 }, { reason: 'held', amount: 0 }], mod: 2, total: 16, band: 'success' });
});

test('a row trims long text and drops the source of each part', () => {
    const row = make('ck_aaaaaaaa', 'rp_00000001', 1, { who: 'x'.repeat(200), parts: [{ source: 'standalone', reason: 'y'.repeat(300), amount: 1 }] });
    assert.equal(row.who.length, 80);
    assert.equal(row.parts[0].reason.length, 120);
    assert.equal('source' in row.parts[0], false);
});

test('rowsFor returns one reply\'s rows in the order they were made; recentRows the newest first, at most the limit', () => {
    const log = { ck_aaaaaaa1: make('ck_aaaaaaa1', 'rp_00000001', 2), ck_aaaaaaa2: make('ck_aaaaaaa2', 'rp_00000002', 1), ck_aaaaaaa3: make('ck_aaaaaaa3', 'rp_00000001', 1) };
    assert.deepEqual(rowsFor(log, 'rp_00000001').map(row => row.id), ['ck_aaaaaaa3', 'ck_aaaaaaa1']);
    assert.deepEqual(rowsFor(log, 'rp_00000009'), []);
    assert.deepEqual(rowsFor(null, 'rp_00000001'), []);
    assert.deepEqual(recentRows(log, 2).map(row => row.id), ['ck_aaaaaaa3', 'ck_aaaaaaa2']);
    assert.equal(recentRows(log).length, 3);
    assert.equal(recentRows(log, 999).length, 3, 'the limit is capped at 60 and the rows are fewer');
    assert.deepEqual(recentRows(undefined), []);
});
