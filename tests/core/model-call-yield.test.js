// A call nothing waits on (`yields`) gives up its turn to one the reply waits on (urgent): cut off on a named connection, left running on
// the chat's own; an urgent call also goes ahead of the ones waiting, and a yielding call's time limit counts from its turn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MODEL_CALL_ERRORS, createCallQueue, createModelCalls } from '../../core/model-call.js';
import { handTimer } from './model-call.helpers.js';

const tick = () => new Promise(resolve => setImmediate(resolve));

/** A model whose calls answer when the test says so: `open[i](text)` answers the i-th call made. */
function held() {
    const model = { made: [], open: [], signals: [] };
    model.call = (prompt, { signal }) => new Promise(resolve => {
        model.made.push(prompt);
        model.open.push(resolve);
        model.signals.push(signal);
    });
    return model;
}

test('an urgent call does not wait for a running call that yields: on a named connection that one is cut off and says so', async () => {
    const model = held();
    const calls = createModelCalls({ call: model.call, queue: createCallQueue(), log: () => {} });
    const background = calls.callModel({ prompt: 'plan', profile: 'Quick', module: 'a', yields: true });
    await tick();
    const roll = calls.callModel({ prompt: 'roll', profile: 'Quick', module: 'b' }, { idle: false, urgent: true });
    await tick();
    assert.deepEqual(model.made, ['plan', 'roll'], 'the urgent call is made at once');
    assert.equal(model.signals[0].aborted, true);
    const cut = await background;
    assert.deepEqual([cut.ok, cut.error, cut.yielded], [false, MODEL_CALL_ERRORS.ABORTED, true]);
    model.open[1]('rolled');
    assert.equal((await roll).text, 'rolled');
});

test('on the chat\'s connection the yielding call goes on beside the urgent one and keeps its answer', async () => {
    const model = held();
    const calls = createModelCalls({ call: model.call, queue: createCallQueue(), log: () => {} });
    const background = calls.callModel({ prompt: 'plan', module: 'a', yields: true });
    await tick();
    const roll = calls.callModel({ prompt: 'roll', module: 'b' }, { idle: false, urgent: true });
    await tick();
    assert.deepEqual(model.made, ['plan', 'roll']);
    assert.equal(model.signals[0].aborted, false);
    model.open[0]('planned');
    model.open[1]('rolled');
    assert.equal((await background).text, 'planned');
    assert.equal((await roll).text, 'rolled');
});

test('an urgent call goes ahead of the calls waiting; a call that does not yield is still waited for', async () => {
    const model = held();
    const calls = createModelCalls({ call: model.call, queue: createCallQueue(), log: () => {} });
    const all = [
        calls.callModel({ prompt: 'one', profile: 'Quick', module: 'a' }),
        calls.callModel({ prompt: 'two', profile: 'Quick', module: 'b' }),
        calls.callModel({ prompt: 'roll', profile: 'Quick', module: 'c' }, { urgent: true }),
    ];
    await tick();
    assert.deepEqual(model.made, ['one']);
    model.open[0]('1');
    await tick();
    assert.deepEqual(model.made, ['one', 'roll']);
    model.open[1]('r');
    await tick();
    model.open[2]('2');
    assert.deepEqual((await Promise.all(all)).map(result => result.text), ['1', '2', 'r']);
});

test('a yielding call\'s time limit starts at its turn, not while it waits', async () => {
    const model = held();
    const timer = handTimer();
    const queue = createCallQueue();
    let release = null;
    const first = queue.run('Quick', () => new Promise(resolve => { release = resolve; }));
    const calls = createModelCalls({ call: model.call, queue, timer, log: () => {} });
    const background = calls.callModel({ prompt: 'plan', profile: 'Quick', module: 'a', yields: true });
    await tick();
    assert.equal(timer.last, null, 'no clock while it waits');
    release();
    await first;
    await tick();
    assert.ok(timer.last > 0, 'the clock runs from its turn');
    model.open[0]('planned');
    assert.equal((await background).text, 'planned');
});
