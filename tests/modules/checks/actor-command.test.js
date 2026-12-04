import test from 'node:test';
import assert from 'node:assert/strict';
import { hashOf, makeState, run, write } from './helpers.js';

const player = { cause: 'ui', settings: {} };

test('a player makes an actor with bonuses; it becomes the default, and the policy hash moves', () => {
    const before = makeState();
    const out = run(before, 'checks.actor', { write: write(), name: 'Rav', bonuses: { STR: 2, 'topic:climb': 1 }, makeDefault: true, expectedHash: hashOf(before) }, player);
    assert.equal(out.ok, true, out.message);
    const actor = Object.values(out.state.domains.checks.policy.actors)[0];
    assert.deepEqual([actor.name, actor.bonuses, out.state.domains.checks.policy.defaultActor], ['Rav', { STR: 2, 'topic:climb': 1 }, actor.id]);
    assert.notEqual(hashOf(out.state), hashOf(before));
});

test('a stale hash, a missing write id, a bad bonus and a story-made actor are refused', () => {
    const state = makeState();
    assert.equal(run(state, 'checks.actor', { write: write(), name: 'Rav', expectedHash: 'not-a-hash' }, player).code, 'INVALID');
    assert.equal(run(state, 'checks.actor', { write: write(), name: 'Rav', expectedHash: '0'.repeat(64) }, player).code, 'STALE');
    assert.equal(run(state, 'checks.actor', { name: 'Rav', expectedHash: hashOf(state) }, player).code, 'INVALID');
    assert.equal(run(state, 'checks.actor', { write: write(), name: 'Rav', bonuses: { LUK: 1 }, expectedHash: hashOf(state) }, player).code, 'INVALID');
    assert.equal(run(state, 'checks.actor', { write: write(), name: 'Rav', bonuses: { STR: 99 }, expectedHash: hashOf(state) }, player).code, 'INVALID');
    assert.equal(run(state, 'checks.actor', { write: write(), name: 'Rav', expectedHash: hashOf(state) }, { cause: 'capture' }).code, 'REFUSED');
    const made = run(state, 'checks.actor', { write: write(), name: 'Rav', expectedHash: hashOf(state) }, player);
    const later = run(made.state, 'checks.actor', { write: write(), name: 'Mo', expectedHash: hashOf(state) }, player);
    assert.equal(later.code, 'STALE');
});

test('a retry with the same write returns the saved result and adds no actor', () => {
    const state = makeState();
    const payload = { write: write(), name: 'Rav', expectedHash: hashOf(state) };
    const first = run(state, 'checks.actor', payload, player);
    const again = run(first.state, 'checks.actor', payload, player);
    assert.equal(again.ok, true, again.message);
    assert.equal(Object.keys(again.state.domains.checks.policy.actors).length, 1);
    assert.deepEqual(again.result, first.result);
    const clash = run(first.state, 'checks.actor', { ...payload, name: 'Other' }, player);
    assert.equal(clash.code, 'CONFLICT');
});
