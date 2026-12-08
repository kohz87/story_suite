// Two cast questions due on the same reply (the day's moves, and a kind of person the reader asks for) go out as one planner call.
// One question alone keeps its own prompt; a combined answer that lacks a part applies the other and treats the missing one as a failed call.
import test from 'node:test';
import assert from 'node:assert/strict';

import { SOUGHT_SYSTEM, SYSTEM } from '../../../../modules/cast/cast/plan.js';
import { bothRequest, splitBoth } from '../../../../modules/cast/cast/plan-parts/both.js';
import { OPENING, castHost, castSource, createFakeModel, entry, people, said, settle, withRoads } from './helpers.js';

const FENNA = entry('fenna', { start: { place: 'Bluewatch docks', goal: 'keep the night ferry running', routine: 'works the night ferry' } });
const ODO = entry('odo', {
    name: 'Brother Odo', aliases: ['Odo'], about: 'A quiet healer who keeps the village infirmary.', role: 'Healer of the village',
    start: { place: 'Harrow', goal: 'Tend the sick.', routine: 'Infirmary by day.' },
});
const DAY2 = ['~ time June 4, 1200, 08:00 am'];
const ASK = 'Is there a healer around?';
const MOVE = '~ cast fenna | Ashford | took the ferry upriver to Ashford';
const SEEK = '? cast odo | "a healer"';
const BOTH = `${MOVE}\nSought:\n${SEEK}`;

async function started(model) {
    const host = await castHost({ source: withRoads(castSource([FENNA, ODO])), model });
    await host.send('Hello.', said('Dawn in Harrow.', OPENING));
    await host.send('Look.', said('Smoke.'));
    return host;
}
// The host fills {{user}} and {{char}} in before the call.
const named = text => text.replaceAll('{{user}}', 'You').replaceAll('{{char}}', 'Narrator');
const isBoth = call => /Question 1/.test(call.prompt);

test('two questions due on one reply: one call, both answers applied by the next reply, neither asked again', async t => {
    t.mock.method(console, 'warn', () => {});
    const model = createFakeModel([BOTH]);
    const host = await started(model);
    try {
        await host.send(ASK, said('Morning. Nobody answers.', DAY2));
        await settle();
        assert.equal(model.calls.length, 1);
        assert.ok(isBoth(model.calls[0]));
        assert.match(model.calls[0].prompt, /The cast:[\s\S]*People who might fit[\s\S]*Sought:/);
        await host.send('I look around.', said(`Brother Odo looks up. ${host.everyone()}`));
        const world = people(host);
        assert.equal(world['ersveil:fenna'].where, 'Ashford');
        assert.equal(world['ersveil:odo'].met?.why, 'sought');
        await host.send('Again.', said('Quiet.'));
        assert.equal(model.calls.length, 1, 'both are marked as asked');
    } finally {
        host.close();
    }
});

test('one question due: the call is the single one, its prompt and system as before', async t => {
    t.mock.method(console, 'warn', () => {});
    const seekModel = createFakeModel([SEEK]);
    const host = await started(seekModel);
    try {
        await host.send(ASK, said('Nobody answers.'));
        await settle();
        assert.equal(seekModel.calls.length, 1);
        assert.equal(isBoth(seekModel.calls[0]), false);
        assert.equal(seekModel.calls[0].system, named(SOUGHT_SYSTEM));
    } finally {
        host.close();
    }
    const moveModel = createFakeModel([MOVE]);
    const other = await started(moveModel);
    try {
        await other.send('Sleep.', said('Morning.', DAY2));
        await settle();
        assert.equal(moveModel.calls.length, 1);
        assert.equal(isBoth(moveModel.calls[0]), false);
        assert.equal(moveModel.calls[0].system, named(SYSTEM));
    } finally {
        other.close();
    }
});

test('an answer missing the sought part applies the moves; the sought question counts as failed and is not asked again', async t => {
    t.mock.method(console, 'warn', () => {});
    const model = createFakeModel([MOVE]);
    const host = await started(model);
    try {
        await host.send(ASK, said('Morning. Nobody answers.', DAY2));
        await settle();
        await host.send('I look around.', said(`Brother Odo looks up. ${host.everyone()}`));
        const world = people(host);
        assert.equal(world['ersveil:fenna'].where, 'Ashford');
        assert.equal(world['ersveil:odo'].met?.why === 'sought', false);
        assert.equal(model.calls.length, 1);
    } finally {
        host.close();
    }
});

test('an answer missing the cast part applies the sought person and tells the failed plan once', async t => {
    t.mock.method(console, 'warn', () => {});
    const model = createFakeModel(['Sought:\n' + SEEK]);
    const host = await started(model);
    try {
        await host.send(ASK, said('Morning. Nobody answers.', DAY2));
        await settle();
        await host.send('I look around.', said(`Brother Odo looks up. ${host.everyone()}`));
        const world = people(host);
        assert.equal(world['ersveil:odo'].met?.why, 'sought');
        assert.equal(world['ersveil:fenna'].where, 'Bluewatch docks');
        assert.equal(host.turn.problems().filter(item => item.code === 'CAST_PLAN_FAILED').length, 1);
    } finally {
        host.close();
    }
});

test('the joined request and the split of its answer', () => {
    const joined = bothRequest({ system: SYSTEM, prompt: 'A' }, { system: SOUGHT_SYSTEM, prompt: 'B' });
    assert.ok(joined.system.startsWith(SYSTEM));
    assert.match(joined.prompt, /Question 1[\s\S]*\nA\n[\s\S]*Question 2[\s\S]*\nB\n[\s\S]*"Sought:"/);
    assert.deepEqual(splitBoth('none\nSought: none'), { move: 'none\n', sought: ' none\n'.replace(' ', '') });
    assert.equal(splitBoth('~ cast a | b | c').sought, null);
    assert.equal(splitBoth('Sought:\n? cast a | "x"').move, null);
    assert.equal(splitBoth('<think>Sought: none</think>\nnone\nSought: none').sought !== null, true);
});
