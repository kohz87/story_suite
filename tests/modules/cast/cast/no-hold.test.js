// The reply is never held for the cast planner: a planner call still in flight does not hold the next reply, the move it would make
// waits (no clock step is written meanwhile), and the answer that lands is used from the next reply, the same as a live reply's record.
import test from 'node:test';
import assert from 'node:assert/strict';

import { OPENING, castHost, castSource, createFakeModel, entry, people, said, settle, withRoads } from './helpers.js';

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
