import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCheck, kind } from '../../../modules/checks/capture.js';
import { CHECKS_PROMPT_BLOCKS } from '../../../modules/checks/prompt-blocks.js';
import { initialChecks } from '../../../modules/checks/state.js';
import { EVIDENCE } from './helpers.js';

const fakeCtx = ({ source = { evidence: EVIDENCE }, settings = {}, checks = initialChecks(), queries = {} } = {}) => {
    const calls = [];
    const ctx = {
        source, settings: () => settings, read: () => checks,
        fail: (code, message) => { throw Object.assign(new Error(message), { code }); },
        call: (name, payload) => { calls.push({ name, payload }); return { summary: 'ok', narrate: false }; },
        query: name => { if (!Object.hasOwn(queries, name)) throw new Error('none'); return queries[name]; },
    };
    return { ctx, calls };
};

test('the line becomes one checks.roll with the skill, the stat, the word as a number and the evidence', () => {
    const { ctx, calls } = fakeCtx();
    const out = applyCheck(ctx, { name: 'Archery', labels: { dc: 'hard', stat: 'dex' } });
    assert.deepEqual(calls, [{ name: 'checks.roll', payload: { skill: 'Archery', evidence: EVIDENCE, stat: 'DEX', dc: 14 } }]);
    assert.equal(out.narrate, true);
});

test('the difficulty word uses the settings; no difficulty leaves dc to the default', () => {
    const { ctx, calls } = fakeCtx({ settings: { dcHard: 16 } });
    applyCheck(ctx, { name: 'Climb', labels: { dc: 'Hard' } });
    applyCheck(ctx, { name: 'Climb', labels: {} });
    assert.equal(calls[0].payload.dc, 16);
    assert.equal('dc' in calls[1].payload, false);
});

test('a refusal: no skill or stat, a bad difficulty, no reply yet, or an unknown actor', () => {
    const { ctx } = fakeCtx();
    assert.throws(() => applyCheck(ctx, { name: '', labels: {} }), error => error.code === 'INVALID');
    assert.throws(() => applyCheck(ctx, { name: 'Climb', labels: { dc: 'impossible' } }), error => error.code === 'INVALID');
    assert.throws(() => applyCheck(fakeCtx({ source: null }).ctx, { name: 'Climb', labels: {} }), error => error.code === 'REFUSED');
    assert.throws(() => applyCheck(ctx, { name: 'Climb', labels: { who: 'Nobody' } }), error => error.code === 'NOT_FOUND');
});

test('the vs name becomes the target person, and an unknown one is refused', () => {
    const known = fakeCtx({ queries: { 'npc.identity': { id: 'np_00000001', name: 'Mira' } } });
    applyCheck(known.ctx, { name: 'Persuade', labels: { vs: 'Mira' } });
    assert.equal(known.calls[0].payload.targetNpc, 'np_00000001');
    const none = fakeCtx({ queries: { 'npc.identity': null } });
    assert.throws(() => applyCheck(none.ctx, { name: 'Persuade', labels: { vs: 'Ghost' } }), error => error.code === 'NOT_FOUND');
});

test('the kind is always taught: its grammar is the fixed line, whatever the chat has on', () => {
    assert.equal(kind.grammar(), CHECKS_PROMPT_BLOCKS.find(block => block.id === 'checks.line.check').text);
    assert.deepEqual(kind.heads, ['? check', '- check #']);
    assert.equal(typeof kind.apply, 'function');
});
