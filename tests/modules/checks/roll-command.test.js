import test from 'node:test';
import assert from 'node:assert/strict';
import { EVIDENCE, hashOf, makeState, run } from './helpers.js';

const QUERIES = {
    'npc.identity': { id: 'np_00000001', name: 'Mira' },
    'npc.socialModifier': { mod: 2, name: 'Mira', skill: 'persuade', reasons: [{ text: 'Mira trusts you', value: 2 }] },
};
const capture = { cause: 'capture', source: { evidence: EVIDENCE }, queries: QUERIES, die: 13 };

test('a check rolls one d20 with the social parts, is banded against the default difficulty and keeps one row for the reply', () => {
    const out = run(makeState(), 'checks.roll', { skill: 'persuade', evidence: EVIDENCE, targetNpc: 'np_00000001' }, capture);
    assert.equal(out.ok, true, out.message);
    const row = Object.values(out.state.domains.checks.log)[0];
    assert.deepEqual([row.die, row.mod, row.total, row.dc, row.band, row.seq, row.who], [13, 2, 15, 15, 'success', 1, 'You']);
    assert.deepEqual(row.parts, [{ reason: 'Mira trusts you', amount: 2 }]);
    assert.equal(out.result.data.v2.result.band, 'success');
    assert.match(out.result.data.v2.result.check, /^ck_[0-9a-z]{8}$/);
});

test('the difficulty default is the check-numbers setting, and a second check on the reply is seq 2', () => {
    const first = run(makeState(), 'checks.roll', { skill: 'climb', evidence: EVIDENCE }, { ...capture, settings: { defaultDc: 12 } });
    assert.equal(Object.values(first.state.domains.checks.log)[0].dc, 12);
    const second = run(first.state, 'checks.roll', { skill: 'lift', evidence: EVIDENCE, stat: 'STR' }, { ...capture, settings: { defaultDc: 12 } });
    assert.deepEqual(Object.values(second.state.domains.checks.log).map(row => row.seq), [1, 2]);
});

test('the same request twice on the same evidence is refused; a player cannot ask for a check', () => {
    const once = run(makeState(), 'checks.roll', { skill: 'persuade', evidence: EVIDENCE, targetNpc: 'np_00000001' }, capture);
    assert.equal(run(once.state, 'checks.roll', { skill: 'persuade', evidence: EVIDENCE, targetNpc: 'np_00000001' }, capture).code, 'REFUSED');
    assert.equal(run(makeState(), 'checks.roll', { skill: 'persuade', evidence: EVIDENCE }, { cause: 'ui', source: { evidence: EVIDENCE } }).code, 'REFUSED');
});

test('unknown evidence, an unknown person and a bad payload are refused without a row', () => {
    const noEvidence = run(makeState(), 'checks.roll', { skill: 'climb', evidence: 'rp_00000009' }, { cause: 'capture', source: { evidence: EVIDENCE } });
    assert.equal(noEvidence.code, 'NOT_FOUND');
    const noPerson = run(makeState(), 'checks.roll', { skill: 'persuade', evidence: EVIDENCE, targetNpc: 'np_00000002' }, { ...capture, queries: { 'npc.identity': null } });
    assert.equal(noPerson.code, 'NOT_FOUND');
    assert.equal(run(makeState(), 'checks.roll', { skill: 'climb', evidence: EVIDENCE, extra: 1 }, capture).code, 'INVALID');
    assert.equal(run(makeState(), 'checks.roll', { skill: 'climb', evidence: EVIDENCE, stat: 'LUK' }, capture).code, 'INVALID');
});

test('the default actor\'s standalone bonus adds to the die and is a part of the row', () => {
    const settings = {};
    const made = run(makeState(), 'checks.actor', { write: 'wr_00000001', name: 'Sai', bonuses: { CHA: 3 }, makeDefault: true, expectedHash: hashOf(makeState(), settings) }, { cause: 'ui', settings });
    assert.equal(made.ok, true, made.message);
    const out = run(made.state, 'checks.roll', { skill: 'persuade', evidence: EVIDENCE }, { ...capture, die: 10, settings });
    const row = Object.values(out.state.domains.checks.log)[0];
    assert.deepEqual([row.mod, row.total, row.band], [3, 13, 'at a cost']);
    assert.deepEqual(row.parts, [{ reason: 'CHA bonus', amount: 3 }]);
    assert.equal(row.who, 'Sai');
});
