// The reply is never held for the cast planner: a planner call still in flight does not hold the next reply, the move it would make
// waits (no clock step is written meanwhile), and the answer that lands is used from the next reply, the same as a live reply's record.
import test from 'node:test';
import assert from 'node:assert/strict';

import { OPENING, castHost, castSource, createFakeModel, entry, people, said, settle, slice, validatorErrors, withRoads } from './helpers.js';

const FENNA = entry('fenna', { start: { place: 'Bluewatch docks', goal: 'keep the night ferry running', routine: 'works the night ferry' } });
const DAY2 = ['~ time June 4, 1200, 08:00 am'];
const ANSWER = '~ cast fenna | Ashford | took the ferry upriver to Ashford for the guild';

const quiet = t => t.mock.method(console, 'warn', () => {});

/** A promise the test resolves by hand (the planner's call answers when the test says so). */
function deferred() {
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    return { promise, resolve };
}

test('a planner call still in flight does not hold the reply, and its answer is used from the next reply', async t => {
    quiet(t);
    const gate = deferred();
    // The first planner call answers when the gate opens; no other call is made.
    const model = createFakeModel([() => gate.promise]);
    const host = await castHost({ source: withRoads(castSource([FENNA])), model });
    await host.send('Hello.', said('Dawn.', OPENING));
    await host.send('Look.', said('Smoke.'));
    // The day changes: the planner is asked after this reply, and the reply itself is not held for it.
    await host.send('Sleep.', said('Morning.', DAY2));
    assert.equal(model.calls.length, 1, 'asked once, after the reply');
    assert.equal(model.pending(), 1, 'still in flight');
    // The next reply goes out while the planner is still out: quickly, and with no move written yet.
    const started = Date.now();
    await host.send('Where is everyone?', said('Nobody knows.'));
    assert.ok(Date.now() - started < 5000, 'the reply did not wait for the planner');
    assert.equal(people(host)['ersveil:fenna'].where, 'Bluewatch docks', 'no move is written while the answer is out');
    assert.equal(model.calls.length, 1, 'the call is not asked again');
    // The answer lands: the next reply applies it (the move is recorded on that reply).
    gate.resolve(ANSWER);
    await settle();
    await host.send('Again.', said('Still here.'));
    assert.equal(people(host)['ersveil:fenna'].where, 'Ashford');
    assert.equal(model.calls.length, 1, 'used, not asked again');
});

test('replies that move the clock while the planner is out neither lose its answer nor ask again; it applies up to the minute it was asked about', async t => {
    quiet(t);
    const gate = deferred();
    const model = createFakeModel([() => gate.promise]);
    const host = await castHost({ source: withRoads(castSource([FENNA])), model });
    try {
        await host.send('Hello.', said('Dawn.', OPENING));
        await host.send('Sleep.', said('Morning.', DAY2));
        await host.send('Walk.', said('An hour on the road.', ['~ time June 4, 1200, 09:00 am']));
        await host.send('Walk on.', said('Another hour.', ['~ time June 4, 1200, 10:00 am']));
        assert.equal(model.calls.length, 1, 'one call, still out');
        assert.equal(people(host)['ersveil:fenna'].where, 'Bluewatch docks');
        gate.resolve(ANSWER);
        await settle();
        await host.send('Look.', said('The river.'));
        assert.equal(people(host)['ersveil:fenna'].where, 'Ashford');
        const day = slice(host).day.at(-1).at;
        await settle();
        assert.equal(model.calls.length, 1, 'the two hours since are not a new batch');
        const live = structuredClone(slice(host));
        host.store.rebuild();
        assert.deepEqual(slice(host), live, 'a rebuild gives the same cast');
        assert.equal(slice(host).day.at(-1).at, day);
        assert.deepEqual(validatorErrors(host), []);
    } finally {
        host.close();
    }
});

test('a redone reply with an earlier clock does not replace a planner call still out; once it is in, the earlier time is asked', async t => {
    quiet(t);
    const told = t.mock.method(console, 'info', () => {});
    const gate = deferred();
    const model = createFakeModel([() => gate.promise, ANSWER]);
    const host = await castHost({ source: withRoads(castSource([FENNA])), model });
    try {
        await host.send('Hello.', said('Dawn.', OPENING));
        await host.send('Sleep.', said('Days pass.', ['~ time June 6, 1200, 08:00 am']));
        await host.swipe(said('One night.', DAY2));
        assert.deepEqual([model.calls.length, model.pending()], [1, 1], 'the call still out is left to finish');
        gate.resolve(ANSWER);
        await settle();
        await host.send('Look.', said('Smoke.'));
        await settle();
        assert.equal(model.calls.length, 2, 'finished, about a later time: asked again');
        assert.ok(told.mock.calls.some(item => String(item.arguments[0]).includes('is not used; asking again')), 'and said so');
        await host.send('Again.', said('Still here.'));
        assert.equal(people(host)['ersveil:fenna'].where, 'Ashford');
    } finally {
        host.close();
    }
});
