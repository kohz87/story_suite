// Two cast questions due on the same reply (the day's moves, and a kind of person the reader asks for) go out as one planner call.
// One question alone keeps its own prompt; a combined answer that lacks a part applies the other and treats the missing one as a failed call.
import test from 'node:test';
import assert from 'node:assert/strict';

import { SOUGHT_SYSTEM, SYSTEM } from '../../../../modules/cast/cast/plan.js';
import { bothRequest, splitBoth } from '../../../../modules/cast/cast/plan-parts/both.js';
import { OPENING, castHost, castSource, createFakeModel, entry, people, said, settle, withRoads } from './helpers.js';

const FENNA = entry('fenna', { start: { place: 'Bluewatch docks', goal: 'keep the night ferry running', routine: 'works the night ferry' } });
const SERA = entry('sera', { start: { place: 'Gwenmar', goal: 'find her brother\'s killer', routine: '' }, drawnTo: ['the man you fought at the weir', 'Harrow'] });
const ODO = entry('odo', {
    name: 'Brother Odo', aliases: ['Odo'], about: 'A quiet healer who keeps the village infirmary.', role: 'Healer of the village',
    start: { place: 'Harrow', goal: 'Tend the sick.', routine: 'Infirmary by day.' },
});
const DAY2 = ['~ time June 4, 1200, 08:00 am'];
const ASK = 'Is there a healer around?';
const MOVE = '~ cast fenna | Ashford | took the ferry upriver to Ashford';
const SEEK = '? cast odo | "a healer"';
const BOTH = `${MOVE}\nSought:\n${SEEK}`;

async function started(model, people = [FENNA, ODO]) {
    const host = await castHost({ source: withRoads(castSource(people)), model });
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
    assert.deepEqual(splitBoth('none\nSought: none'), { move: 'none\n', sought: 'none\n' });
    assert.deepEqual(splitBoth('~ cast a | b | c'), { move: '~ cast a | b | c', sought: null });
    assert.equal(splitBoth('Sought:\n? cast a | "x"').move, null);
    assert.deepEqual(splitBoth('<think>Sought: none</think>\nnone\nSought: none'), { move: '\nnone\n', sought: 'none\n' });
});

const SHAPES = {
    'bold around the word': `${MOVE}\n**Sought:**\n${SEEK}`,
    'bold, colon outside': `${MOVE}\n**Sought**:\n${SEEK}`,
    'heading': `${MOVE}\n## Sought:\n${SEEK}`,
    'same line': `none\nSought: ${SEEK}`,
    'question label': `${MOVE}\nQuestion 2 (Sought):\n${SEEK}`,
    'question heading, no colon': `${MOVE}\n## Question 2\n${SEEK}`,
    'part two': `Part one:\nnone\nPart two:\n${SEEK}`,
    'no marker at all': `${MOVE}\n${SEEK}`,
    'sought in part one prose': `Sought: first I consider the cast.\n${BOTH}`,
    'bare Sought, no colon': `${MOVE}\nSought\n${SEEK}`,
    'windows line ends': `${MOVE}\r\nSought:\r\n${SEEK}\r\n`,
    'fenced': `\`\`\`\n${BOTH}\n\`\`\``,
    'later line starting with Sought': `${BOTH}\nSought: that is all.`,
    'question 2 prose in part one': `${MOVE}\nQuestion 2 seems to ask for a healer.\n~ cast odo | Gwenmar | went to Gwenmar for herbs\nSought:\n${SEEK}`,
    'part two prose in part one': `${MOVE}\nPart two of her day: she rests.\n~ cast odo | Gwenmar | went to Gwenmar for herbs\nSought:\n${SEEK}`,
};

test('the split finds the sought part in the shapes a model writes it', () => {
    for (const [name, text] of Object.entries(SHAPES)) {
        const parts = splitBoth(text);
        assert.match(parts.sought ?? '', /\? cast odo/, name);
        assert.notEqual(parts.move, null, name);
    }
    assert.match(splitBoth(SHAPES['sought in part one prose']).move, /~ cast fenna/);
    assert.match(splitBoth(SHAPES['bold, colon outside']).move, /~ cast fenna/);
    for (const name of ['question 2 prose in part one', 'part two prose in part one']) assert.match(splitBoth(SHAPES[name]).move, /~ cast fenna[\s\S]*~ cast odo/, name);
    assert.match(splitBoth(`none\nQuestion 2 - a kind of person\n${SEEK}`).sought ?? '', /\? cast odo/);
    const prose = splitBoth('Nobody changed.\nSought:\nnone');
    assert.deepEqual([prose.move, prose.sought.trim()], ['Nobody changed.\n', 'none']);
    assert.equal(splitBoth('none\nSought:').sought, null);
    assert.equal(splitBoth('none\nSought:\nNobody fits.').sought, null);
    assert.deepEqual(splitBoth('none\nnone'), { move: 'none\nnone', sought: null });
});

test('part one in prose only is an empty answer, as when sent alone: the sought part still applies and no failed plan is told', async t => {
    t.mock.method(console, 'warn', () => {});
    const model = createFakeModel([`Nobody has changed.\nSought:\n${SEEK}`]);
    const host = await started(model);
    try {
        await host.send(ASK, said('Morning. Nobody answers.', DAY2));
        await settle();
        await host.send('I look around.', said(`Brother Odo looks up. ${host.everyone()}`));
        assert.equal(people(host)['ersveil:odo'].met?.why, 'sought');
        assert.equal(host.turn.problems().filter(item => item.code === 'CAST_PLAN_FAILED').length, 0);
        // The sought part was read: on the next reply the sought person arrives as sought.
        await host.send('I wait.', said('Odo walks up the lane.'));
        assert.equal(people(host)['ersveil:odo'].met?.why, 'sought');
    } finally {
        host.close();
    }
});

test('a bold marker in the combined answer still gives the sought person', async t => {
    t.mock.method(console, 'warn', () => {});
    const model = createFakeModel([`${MOVE}\n**Sought**:\n${SEEK}`]);
    const host = await started(model);
    try {
        await host.send(ASK, said('Morning. Nobody answers.', DAY2));
        await settle();
        await host.send('I look around.', said(`Brother Odo looks up. ${host.everyone()}`));
        assert.equal(people(host)['ersveil:odo'].met?.why, 'sought');
        assert.equal(people(host)['ersveil:fenna'].where, 'Ashford');
    } finally {
        host.close();
    }
});

test('a goal judged and a kind of person sought on the same reply: one call, the arrival and the sought person both apply', async t => {
    t.mock.method(console, 'warn', () => {});
    const model = createFakeModel(['> cast sera | the fight at the weir reached her\nSought:\n' + SEEK]);
    const host = await castHost({ source: withRoads(castSource([FENNA, SERA, ODO])), model });
    try {
        await host.send('Hello.', said('Dawn.', OPENING));
        await host.send('Look.', said('Smoke.'));
        await host.send(ASK, said('You beat the man you fought at the weir, and the weir runs red.', ['~ time June 3, 1200, 12:30 pm']));
        await settle();
        assert.equal(model.calls.length, 1);
        assert.ok(isBoth(model.calls[0]));
        assert.match(model.calls[0].prompt, /drawn-to phrase the recent story touches/);
        await host.send('I look around.', said(`Sera rests by the man you fought at the weir.`));
        const world = people(host);
        assert.equal(world['ersveil:sera'].met?.why, 'goal');
        // One meeting a reply: the goal arrival takes this one; the sought answer was read (the joined call is not asked again, no plan failed).
        assert.equal(model.calls.length, 1);
        assert.equal(host.turn.problems().filter(item => item.code === 'CAST_PLAN_FAILED').length, 0);
    } finally {
        host.close();
    }
});

test('a sought question the story has left behind by its turn is left out of the combined call: the moves go alone and it is dropped', async t => {
    t.mock.method(console, 'warn', () => {});
    let open = null;
    // The first call hangs until the test answers it; the next two questions wait their turn behind it.
    const model = createFakeModel([], { fallback: () => (open ? MOVE : new Promise(resolve => { open = resolve; })) });
    const host = await started(model);
    try {
        await host.send('Is there a healer around, try 1?', said('Nobody answers.'));
        await host.send('Is there a healer around, try 2?', said('Morning. Nobody answers.', DAY2));
        await host.send('Is there a smith around?', said('Nobody answers.'));
        await host.send('Is there a baker around?', said('Nobody answers.'));
        open('');
        await settle();
        const moveCalls = model.calls.filter(call => /The cast:/.test(call.prompt));
        assert.equal(moveCalls.length, 1);
        assert.equal(isBoth(moveCalls[0]), false, 'try 2 is two replies behind: the moves go alone');
        assert.equal(model.calls.filter(call => /People who might fit/.test(call.prompt)).length, 1, 'only the first question went out; try 2 is never sent');
        assert.equal(people(host)['ersveil:fenna'].where, 'Bluewatch docks', 'the moves are not applied before a reply reads them');
    } finally {
        host.close();
    }
});
