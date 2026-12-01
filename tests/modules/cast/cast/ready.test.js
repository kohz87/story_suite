// The planner's answers are read without waiting: a plan in flight is 'pending' and gives nothing; a settled one is ready.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createPlans } from '../../../../modules/cast/cast/plan.js';
import { planState, readyPlan } from '../../../../modules/cast/cast/plan-parts/ready.js';

const deferred = () => {
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    return { promise, resolve };
};

test('an unknown key is none, and nothing is ready', () => {
    const plans = createPlans();
    assert.equal(planState(plans, 'batch|a'), 'none');
    assert.equal(readyPlan(plans, 'batch|a'), null);
    assert.equal(planState(null, 'batch|a'), 'none', 'no plans at all: none, never a throw');
    assert.equal(readyPlan(undefined, 'batch|a'), null);
});

test('a plan in flight is pending at once, and is not ready however long the caller would look', async () => {
    const plans = createPlans();
    const gate = deferred();
    plans.start('batch|a', () => gate.promise.then(() => ({ ok: true, moves: [] })));
    assert.equal(planState(plans, 'batch|a'), 'pending', 'read synchronously, straight after the start');
    assert.equal(readyPlan(plans, 'batch|a'), null, 'pending gives nothing, so the reply does not wait for it');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(readyPlan(plans, 'batch|a'), null, 'still pending while its call has not answered');
    gate.resolve();
    await plans.idle();
    assert.equal(planState(plans, 'batch|a'), 'settled');
    assert.deepEqual(readyPlan(plans, 'batch|a').result, { ok: true, moves: [] });
});

test('a failed plan is settled too (the reply is told of the failure, not left waiting)', async () => {
    const plans = createPlans();
    plans.start('judge|b', () => Promise.reject(new Error('connection lost')));
    await plans.idle();
    const entry = readyPlan(plans, 'judge|b');
    assert.equal(planState(plans, 'judge|b'), 'settled');
    assert.equal(entry.status, 'failed');
});

test('a dropped plan is none again, and only the most recent plans are kept', async () => {
    const plans = createPlans({ size: 2 });
    for (const key of ['k1', 'k2', 'k3']) {
        plans.start(key, () => ({ ok: true }));
        await plans.idle();
    }
    assert.equal(planState(plans, 'k1'), 'none', 'the oldest is dropped past the size');
    assert.equal(planState(plans, 'k3'), 'settled');
    plans.clear();
    assert.equal(planState(plans, 'k3'), 'none');
});

test('only finished plans are let go past the size: one still pending is paid for and stays', async () => {
    const plans = createPlans({ size: 1 });
    const gate = deferred();
    plans.start('out', () => gate.promise);
    plans.start('queued', () => ({ ok: true }));
    assert.deepEqual([planState(plans, 'out'), planState(plans, 'queued')], ['pending', 'pending']);
    gate.resolve({ ok: true });
    await plans.idle();
    plans.start('next', () => ({ ok: true }));
    await plans.idle();
    assert.deepEqual(['out', 'queued', 'next'].map(key => planState(plans, key)), ['none', 'none', 'settled']);
});

test('letting go of an answer nothing read is logged; a read one goes quietly; a run that made no call is forgotten', async t => {
    const told = t.mock.method(console, 'info', () => {});
    const plans = createPlans({ size: 1 });
    const done = async key => {
        const entry = plans.start(key, () => ({ ok: true }));
        await plans.idle();
        return entry;
    };
    (await done('read')).used = true;
    await done('unread');
    assert.equal(told.mock.callCount(), 0, 'the read one went quietly');
    await done('next');
    assert.equal(told.mock.callCount(), 1);
    assert.match(told.mock.calls[0].arguments[0], /never read is let go/);
    plans.start('skipped', () => ({ unasked: true }));
    await plans.idle();
    assert.equal(planState(plans, 'skipped'), 'none');
});
