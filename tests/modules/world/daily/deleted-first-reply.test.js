// The chat's first exchange deleted, read again or swiped: no later reply loses its world step, and the conditions are neither lost, doubled nor reset: the start state's
// are back with the next world step, another reply's stay, and a cleared one stays cleared. A reload and a branch agree.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createHost } from '../../../../testkit/index.js';
import { createModule } from '../../../../modules/director/module.js';
import { validateConditions } from '../../../../modules/world/chronicle/conditions/validate.js';
import { agrees, chronicle, dailyOf, FEATURE, newHost, reply, world } from './daily-host.helpers.js';
import { greetingOf, lined, pack, LINE, PROSE } from '../../time/start-line/start.helpers.js';

const CONDITIONS = [
    { name: 'unrest', scope: 'place', fades: 'until cleared', means: 'Crowds in the streets.' },
    { name: 'plague', scope: 'place', fades: 'until cleared', means: 'Doors are marked.' },
    { name: 'gate-shut', scope: 'place', fades: 'until cleared', means: 'Nobody comes in.' },
];
const PACK = JSON.stringify({ ...JSON.parse(pack()), content: { ...JSON.parse(pack()).content, conditions: CONDITIONS } });
const SETS = { events: [{ id: 'sickness', kind: 'one-off', certainty: 'set-in-motion', where: ['Hulkrow'], window: { after: 'start + 1 day', within: '1 day' }, ends_when: 'instant', effects: { set: ['plague@Hulkrow: 300 days'] }, summary: 'Sickness in Hulkrow.' }] };
const keys = h => Object.keys(chronicle(h).conditions ?? {}).sort();
const day = (text = 'A day passes.', lines = []) => reply(text, ['! time +1d', ...lines]);
const sound = async (h, label) => { assert.deepEqual(h.store.problems(), [], label); await agrees(h, label); };
async function chat(greeting, spec = {}) {
    const h = await newHost(true, spec, { modules: { 'story-director': { 'tracker.maxJump': 3650 } } }, PACK);
    await h.st.loadChat([greetingOf(greeting)]);
    return h;
}
const deleteFirst = async h => { await h.st.deleteMessage(1); await h.st.deleteMessage(1); };

for (const [label, greeting, jumps, opening] of [['the pack\'s own date', PROSE, [], []], ['an early start', lined(LINE), [3650, 740], ['~ world Gate — the gate is shut | place: Hulkrow | conditions: +gate-shut']]]) {
    test(`${label}: the first exchange deleted: the later steps stand and the next one holds the start state's conditions`, async () => {
        const h = await chat(greeting, SETS);
        await h.send('Go on.', reply('The story opens.', ['~ place Hulkrow', ...opening]));
        // An early start: the world's date is reached twelve years on, in two jumps.
        for (const days of jumps) await h.send('On.', reply('Years.', [`! time +${days}d`]));
        for (let i = 0; i < 3; i += 1) await h.send('On.', day());
        assert.deepEqual(keys(h), [...(opening.length ? ['gate-shut@Hulkrow'] : []), 'plague@Hulkrow', 'unrest@Bluewatch']);
        const was = dailyOf(h).day;
        await deleteFirst(h);
        await sound(h, 'deleted');
        assert.equal(dailyOf(h).day, was, 'the last step stands');
        assert.ok(keys(h).includes('plague@Hulkrow'), 'what a later step set stands');
        await h.send('On.', day());
        await h.send('On.', day());
        assert.deepEqual(keys(h), ['plague@Hulkrow', 'unrest@Bluewatch']);
        await sound(h, 'played on');
        await h.swipe(day('Another day.'));
        await sound(h, 'swiped');
        assert.equal((await h.sdk.reread(4)).ok, true);
        await sound(h, 're-read');
        assert.deepEqual(keys(h), ['plague@Hulkrow', 'unrest@Bluewatch']);
        // The first one left is now the chat's first step: its own days are told again, the start state stands.
        assert.equal((await h.sdk.reread(2)).ok, true);
        await sound(h, 'the first one left, re-read');
        assert.ok(keys(h).includes('unrest@Bluewatch'));
        h.done();
    });
}

// A chat saved before the world's seed made the table: the first reply's record carries it whole.
const savedBefore = chat => {
    const [greeting, , first] = chat.map(message => message.extra?.storySuite);
    greeting.ops = greeting.ops.filter(op => op.path !== '/domains/chronicle/conditions');
    const made = first.ops.find(op => op.path.startsWith('/domains/chronicle/conditions/'));
    Object.assign(made, { path: '/domains/chronicle/conditions', value: { [made.path.split('/').pop()]: made.value } });
    for (const record of [greeting, first]) delete record.stateHash;
    return chat;
};

test('a chat whose first reply made the table itself: the first exchange deleted, the later steps stand', async () => {
    const h = await chat(PROSE, SETS);
    await h.send('Go on.', reply('The story opens.', ['~ place Hulkrow']));
    for (let i = 0; i < 3; i += 1) await h.send('On.', day());
    const was = world(h);
    await h.st.loadChat(savedBefore(structuredClone(h.ctx.chat)));
    assert.deepEqual(h.store.problems(), []);
    assert.equal(world(h), was, 'it loads as it was saved');
    const last = dailyOf(h).day;
    await deleteFirst(h);
    await sound(h, 'deleted');
    assert.equal(dailyOf(h).day, last);
    assert.deepEqual(keys(h), ['plague@Hulkrow']);
    h.done();
});

test('a start condition the story cleared stays cleared after the first exchange goes', async () => {
    const h = await chat(PROSE);
    await h.send('Go on.', reply('The story opens.', ['~ place Hulkrow']));
    await h.send('On.', reply('Calm at last.', ['! time +1h', '~ world Calm — the crowds go home | place: Bluewatch | conditions: -unrest']));
    assert.deepEqual(keys(h), []);
    await h.send('On.', day());
    await deleteFirst(h);
    for (let i = 0; i < 3; i += 1) await h.send('On.', day());
    assert.deepEqual(keys(h), []);
    await sound(h, 'cleared');
    h.done();
});

for (const [label, lines, after] of [['an hour on', ['! time +1h'], 1], ['three days on, in one reply', ['! time +3d'], 1], ['an hour on, then a year', ['! time +1h'], 364]]) {
    test(`a start condition ended after the first exchange went, before the next world step (${label}), stays ended`, async () => {
        const h = await chat(PROSE);
        await h.send('Go on.', reply('The story opens.', ['~ place Hulkrow']));
        await h.send('On.', day());
        await deleteFirst(h);
        await h.send('On.', reply('Calm at last.', [...lines, '~ world Calm — the crowds go home | place: Bluewatch | conditions: -unrest']));
        for (const days of [after, 1, 1]) await h.send('On.', reply('On.', [`! time +${days}d`]));
        assert.deepEqual(keys(h), []);
        assert.equal(dailyOf(h).began, undefined);
        await sound(h, label);
        h.done();
    });
}

test('with the first reply still there a start condition ends as before: a timed one at its time, one set again by a line only when it is cleared', async () => {
    const doc = JSON.parse(PACK);
    doc.content.start.world.set = ['unrest@Bluewatch', 'plague@Hulkrow: 5 days'];
    const h = await newHost(true, {}, { modules: { 'story-director': { 'tracker.maxJump': 3650 } } }, JSON.stringify(doc));
    await h.st.loadChat([greetingOf(PROSE)]);
    await h.send('Go on.', reply('The story opens.', ['~ place Hulkrow']));
    await h.send('On.', day('More of it.', ['~ world Riot — a riot | place: Bluewatch | conditions: +unrest']));
    assert.deepEqual(keys(h), ['plague@Hulkrow', 'unrest@Bluewatch']);
    await h.send('On.', reply('A year.', ['! time +364d']));
    await h.send('On.', day());
    assert.deepEqual(keys(h), ['unrest@Bluewatch']);
    await h.send('On.', reply('Calm.', ['! time +1h', '~ world Riot — it ends | place: Bluewatch | conditions: -unrest']));
    for (const days of [1, 364, 1]) await h.send('On.', reply('On.', [`! time +${days}d`]));
    assert.deepEqual(keys(h), []);
    await sound(h, 'ended');
    h.done();
});

test('a condition the first reply sets when read again is not reset by the later replies\' own; a reload, a branch and a rewind agree', async () => {
    const h = await newHost(true, SETS, { modules: { 'story-director': { 'tracker.maxJump': 60 } } }, JSON.stringify({ ...JSON.parse(PACK), content: { ...JSON.parse(PACK).content, start: {} } }));
    await h.send('Go on.', reply('The story opens.', ['~ time June 3, 1200, 08:00 am', '~ place Hulkrow']));
    await h.send('On.', day('The gate.', ['~ world Gate — the gate is shut | place: Hulkrow | conditions: +gate-shut']));
    await h.send('On.', day());
    assert.deepEqual(keys(h), ['gate-shut@Hulkrow', 'plague@Hulkrow']);
    h.ctx.chat[2].mes = reply('The story opens on a riot.', ['~ time June 3, 1200, 08:00 am', '~ place Hulkrow', '~ world Riot — a riot | place: Bluewatch | conditions: +unrest']);
    assert.equal((await h.sdk.reread(2)).ok, true);
    assert.deepEqual(keys(h), ['gate-shut@Hulkrow', 'plague@Hulkrow', 'unrest@Bluewatch']);
    await sound(h, 're-read');
    const branch = await createHost({ modules: [createModule()], settings: { modules: { 'story-director': { 'tracker.maxJump': 60 } } } });
    branch.features.set(FEATURE, true);
    await branch.st.loadChat(structuredClone(h.ctx.chat.slice(0, 3)));
    while (h.ctx.chat.length > 3) await h.st.deleteMessage(h.ctx.chat.length - 1);
    assert.equal(world(branch), world(h), 'a branch is the chat rewound to it');
    assert.deepEqual(keys(h), ['unrest@Bluewatch']);
    branch.close();
    h.done();
});

test('a line that sets again what a deleted reply had set keeps the rest of its changes', async () => {
    const h = await chat(PROSE);
    await h.send('Go on.', reply('The story opens.', ['~ place Hulkrow']));
    await h.send('On.', day('The gate.', ['~ world Gate — the gate is shut | place: Hulkrow | conditions: +gate-shut']));
    await h.send('On.', day('Still shut.', ['~ world Siege — men before the walls | place: Hulkrow | conditions: +gate-shut']));
    await h.st.deleteMessage(4);
    await sound(h, 'deleted');
    assert.ok(Object.values(chronicle(h).events).some(event => event.name === 'Siege'));
    h.done();
});

test('the validator takes conditions several replies left past the cap, and refuses one change that sets too many', () => {
    const table = (count, rev, ref = i => `place ${i}`) => Object.fromEntries(Array.from({ length: count }, (_, i) => [`c${i}@${ref(i)}`, { name: `c${i}`, scope: 'place', ref: ref(i), since: 0, fadesAt: null, why: '', by: 'code', rev: rev(i) }]));
    assert.deepEqual(validateConditions(table(65, i => i % 2)), []);
    assert.deepEqual(validateConditions(table(9, i => i % 2, () => 'Hulkrow')), []);
    assert.match(validateConditions(table(65, () => 1)).join(' '), /at most 64 conditions/);
    assert.match(validateConditions(table(9, () => 1, () => 'Hulkrow')).join(' '), /at most 8 conditions on "Hulkrow"/);
});
