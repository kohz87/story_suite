// A call nothing waits on (`yields`) gives up its turn to one the reply waits on (urgent) and goes on beside it, never cut off; an
// urgent call also goes ahead of the ones waiting, and a yielding call's time limit counts from its turn.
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

for (const profile of ['', 'Quick']) {
    test(`an urgent call does not wait for a running call that yields: that one goes on beside it and keeps its answer (${profile || 'the chat\'s connection'})`, async () => {
        const model = held();
        const calls = createModelCalls({ call: model.call, queue: createCallQueue(), log: () => {} });
        const background = calls.callModel({ prompt: 'plan', profile, module: 'a', yields: true });
        await tick();
        const roll = calls.callModel({ prompt: 'roll', profile, module: 'b' }, { idle: false, urgent: true });
        await tick();
        assert.deepEqual(model.made, ['plan', 'roll'], 'the urgent call is made at once');
        assert.equal(model.signals[0].aborted, false, 'never cut off');
        model.open[1]('rolled');
        assert.equal((await roll).text, 'rolled');
        model.open[0]('planned');
        assert.equal((await background).text, 'planned');
    });
}

test('while a call that gave way is still running, only urgent calls join it: the next background one waits for its end', async () => {
    const model = held();
    const queue = createCallQueue();
    const calls = createModelCalls({ call: model.call, queue, log: () => {} });
    const ask = (prompt, module, extra = {}, internal = {}) => calls.callModel({ prompt, module, profile: 'Quick', ...extra }, internal);
    const a = ask('a', 'a', { yields: true });
    await tick();
    const b = ask('b', 'b', { yields: true });
    const roll = ask('roll', 'c', {}, { urgent: true });
    await tick();
    assert.deepEqual(model.made, ['a', 'roll']);
    model.open[1]('rolled');
    await roll;
    await tick();
    assert.deepEqual(model.made, ['a', 'roll'], 'b waits while a is still running');
    const again = ask('roll again', 'd', {}, { urgent: true });
    await tick();
    assert.deepEqual(model.made, ['a', 'roll', 'roll again'], 'an urgent call still goes at once');
    model.open[2]('rolled');
    await again;
    const late = ask('late', 'e');
    await tick();
    assert.equal(model.made.length, 3, 'a call that comes later waits too');
    model.open[0]('A');
    await a;
    await tick();
    assert.equal(model.made[3], 'b');
    model.open[3]('B');
    await b;
    await tick();
    model.open[4]('L');
    assert.equal((await late).text, 'L');
    assert.deepEqual([queue.stats().waiting, queue.stats().running], [0, 0]);
});

test('a helper that gives way frees its turn too, and its time limit still counts from the ask', async () => {
    const model = held();
    const timer = handTimer();
    const calls = createModelCalls({ call: model.call, queue: createCallQueue(), timer, log: () => {} });
    const repair = calls.callModel({ prompt: 'repair', profile: 'Quick', module: 'a' }, { idle: false, givesWay: true });
    assert.ok(timer.last > 0, 'the clock runs from the ask');
    await tick();
    const roll = calls.callModel({ prompt: 'roll', profile: 'Quick', module: 'b' }, { idle: false, urgent: true });
    await tick();
    assert.deepEqual(model.made, ['repair', 'roll']);
    assert.equal(model.signals[0].aborted, false);
    model.open[0]('repaired');
    model.open[1]('rolled');
    assert.deepEqual([(await repair).text, (await roll).text], ['repaired', 'rolled']);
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
