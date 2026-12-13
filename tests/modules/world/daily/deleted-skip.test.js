// Fifteen year-long skips in a row and then a deletion, a swipe or a Re-read of an earlier one: no later skip loses its world step. The resolved news is at its ceiling
// from the first skip on, so a deleted skip's pruning comes undone (SPEC §2.2 rule a): the surplus goes at the next world write, and the rebuild and a reload agree throughout.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { agrees, chronicle, dailyOf, newHost, reply, world } from './daily-host.helpers.js';
import { greetingOf, lined, LINE, pack } from '../../time/start-line/start.helpers.js';

const PLACES = ['Highmark', 'Bluewatch'];
const YEARLY = {
    realms: [{ name: 'March Realm', regions: ['The March'] }],
    events: Array.from({ length: 12 }, (_, i) => ({
        id: `fair${i}`, kind: 'recurring', certainty: 'possible', chance: '100% per season', where: [PLACES[i % 2]], cooldown: '20 days', ends_when: 'instant', severity: 'minor',
        ...(i === 0 ? { effects: { set: ['grain-dear@The March: 30 days'] } } : {}), summary: `Fair number ${i} opens.`,
    })),
};
const skip = (text = 'A year on.') => reply(text, ['! time +364d']);
const resolved = h => Object.values(chronicle(h).events).filter(event => event.state === 'resolved').length;
const rows = h => JSON.stringify([dailyOf(h), Object.values(chronicle(h).events).filter(event => event.rev === Math.max(...Object.values(chronicle(h).events).map(each => each.rev)))]);

/** A chat of an opening reply and fifteen skips; `at`: where the skips stand in it. */
async function fifteen() {
    const h = await newHost(true, YEARLY, { modules: { 'story-director': { 'tracker.maxJump': 365 } } });
    await h.send('Begin.', reply('Dust.', ['~ time June 3, 1200, 08:00 pm', '~ place Highmark']));
    for (let i = 0; i < 15; i += 1) await h.send('A year passes.', skip());
    assert.equal(resolved(h), 30, 'the resolved news is at its ceiling');
    return { h, at: h.ctx.chat.flatMap((message, i) => (/^A year on/.test(message.mes) ? [i] : [])) };
}
const kept = async (h, last, label) => {
    assert.deepEqual(h.store.problems(), [], label);
    assert.equal(rows(h), last, `${label}: the last skip's world step and news stand`);
    await agrees(h, label);
};

for (const [label, gone] of [['the first two', [1, 0]], ['one in the middle', [7]], ['five of them', [13, 9, 8, 4, 0]]]) {
    test(`fifteen year-long skips, ${label} deleted: every later skip keeps its step, and the next one brings the news back to its ceiling`, async () => {
        const { h, at } = await fifteen();
        const last = rows(h), day = dailyOf(h).day;
        for (const k of gone) { await h.st.deleteMessage(at[k]); await kept(h, last, `${label} (skip ${k + 1})`); }
        for (let i = 0; i <= gone.length; i += 1) await h.send('On.', skip());
        assert.ok(dailyOf(h).day > day, 'the world goes on once the clock has passed the last world day');
        assert.equal(resolved(h), 30);
        assert.deepEqual(h.store.problems(), []);
        await agrees(h, `${label}, played on`);
        h.done();
    });
}

test('after two deletions: a Re-read of an earlier skip, then a swipe of the last, keep every other step', async () => {
    const { h, at } = await fifteen();
    const last = rows(h);
    await h.st.deleteMessage(at[10]);
    await h.st.deleteMessage(at[3]);
    h.ctx.chat[at[6] - 1].mes = skip('A shorter time.').replace('364', '200');
    assert.equal((await h.sdk.reread(at[6] - 1)).ok, true);
    await kept(h, last, 're-read');
    await h.swipe(skip('A year, told otherwise.'));
    assert.deepEqual(h.store.problems(), []);
    await agrees(h, 'swiped');
    h.done();
});

test('an early start (years before the pack\'s date): a skip deleted before, across and after that date loses no other step', async () => {
    const events = YEARLY.events.map((event, i) => ({ ...event, where: [['Bluewatch', 'Hulkrow'][i % 2]], effects: undefined }));
    const h = await newHost(true, { events }, { modules: { 'story-director': { 'tracker.maxJump': 365 } } }, pack());
    await h.st.loadChat([greetingOf(lined(LINE))]);
    await h.send('Begin.', reply('Dust.', ['~ place Hulkrow']));
    for (let i = 0; i < 15; i += 1) await h.send('A year passes.', skip());
    assert.equal(resolved(h), 30);
    for (const at of [28, 24, 12]) {
        await h.st.deleteMessage(at);
        assert.deepEqual(h.store.problems(), [], `message ${at}`);
        assert.ok(dailyOf(h).day >= Math.floor(h.head().domains.director.time.minutes / 1440), 'every day up to the clock is stepped');
        await agrees(h, `message ${at}`);
    }
    h.done();
});

test('the last skip and the reply after it deleted, then the skip told again: the world is that of a chat that skipped once, with no wait', async () => {
    const h = await newHost(true, YEARLY, { modules: { 'story-director': { 'tracker.maxJump': 365 } } });
    await h.send('Begin.', reply('Dust.', ['~ time June 3, 1200, 08:00 pm', '~ place Highmark']));
    await h.send('A year passes.', skip());
    const before = structuredClone(h.ctx.chat), stood = dailyOf(h).day;
    const news = () => JSON.stringify(Object.values(chronicle(h).events).map(({ name, summary, state, since }) => [name, summary, state, since]).sort());
    await h.send('A year passes.', skip());
    // (`rev`, the change counter, may count one more: a deletion can store a note of its own)
    const told = () => [world(h).replace(/"rev":\d+/g, ''), news()];
    const once = told();
    await h.send('On.', reply('An hour on.', ['! time +1h']));
    while (h.ctx.chat.length > before.length) await h.st.deleteMessage(h.ctx.chat.length - 1);
    assert.equal(dailyOf(h).day, stood, 'the world is back with the clock');
    await h.send('A year passes.', skip());
    assert.equal(dailyOf(h).day, stood + 364, 'every day of the new skip is stepped');
    assert.deepEqual(told(), once);
    assert.deepEqual(h.store.problems(), []);
    await agrees(h, 'skipped again');
    h.done();
});
