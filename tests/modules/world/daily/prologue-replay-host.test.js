// The prologue's start state follows the replies that exist now: deleting or editing the reply that crossed the start date takes its release with it (never facts
// without their conditions), a later reply that still reaches the date releases it instead, and whichever reply crosses it, however far it jumps, the state is dated on
// the start date.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { runDays } from '../../../../modules/world/daily/step.js';
import { dailyOf, reply, world as snapshot } from './daily-host.helpers.js';
import { world as made } from './helpers.js';
import { check, fact, host, lastIndex, packWith, play, setClock, unrest } from './prologue-fix.helpers.js';

const both = (h, there, label) => {
    assert.equal(Boolean(unrest(h)), there, `${label}: condition`);
    assert.equal(Boolean(fact(h)), there, `${label}: fact`);
    assert.equal(Number.isInteger(dailyOf(h).held), !there, `${label}: held`);
};
const crossing = async () => {
    const h = await host();
    await setClock(h, 611, 9, 27);
    await play(h);
    await play(h, ['! time +4d']);
    const at = lastIndex(h);
    await play(h, ['! time +1d']);
    both(h, true, 'built');
    return { h, at };
};
const startDay = h => dailyOf(h).prologue;

test('deleting the reply that crossed the date puts the hold back; a later reply that reaches it releases it; rebuild is live', async () => {
    const { h, at } = await crossing();
    await h.st.deleteMessage(at);
    both(h, false, 'after the delete (the clock is back on 28 September)');
    await check(h, 'deleted');
    await play(h, ['! time +5d']);
    both(h, true, 'reached again');
    assert.equal(unrest(h).since, startDay(h) * 1440);
    await check(h, 'reached again');
    h.done();
});

test('editing the crossing reply to one hour and reading it again does the same', async () => {
    const { h, at } = await crossing();
    h.ctx.chat[at].mes = reply('An hour.', ['~ place Highmark', '! time +1h']);
    assert.equal((await h.sdk.reread(at)).ok, true);
    both(h, false, 'after the Re-read');
    await check(h, 're-read short');
    await play(h, ['! time +3d']);
    both(h, true, 'crossed again');
    await check(h, 'crossed again');
    h.done();
});

test('when a later reply still reaches the date after the delete, it releases the state, dated on the start date', async () => {
    const h = await host();
    await setClock(h, 611, 9, 27);
    await play(h);
    await play(h, ['! time +4d']);
    const at = lastIndex(h);
    await play(h, ['! time +10d']);
    await play(h, ['! time +1d']);
    await h.st.deleteMessage(at);
    both(h, true, 'the next reply is the first to reach it');
    assert.equal(unrest(h).since, startDay(h) * 1440);
    assert.equal(fact(h).day, startDay(h));
    await check(h, 'moved release');
    h.done();
});

test('deleting the first stepped reply (the one that set the hold) keeps the chat a prologue', async () => {
    const { h } = await crossing();
    await h.st.deleteMessage(2);
    assert.equal(Boolean(unrest(h)), Boolean(fact(h)), 'never a fact without its condition');
    assert.equal(typeof dailyOf(h).prologue, 'number');
    await check(h, 'first step deleted');
    h.done();
});

test('swiping the head after the release and back keeps one state', async () => {
    const { h } = await crossing();
    const live = snapshot(h).replace(/"rev":\d+,?/g, '');
    await h.swipe(reply('Else.', ['~ place Highmark', '! time +2d']));
    await h.st.swipeTo(lastIndex(h), 0);
    assert.equal(snapshot(h).replace(/"rev":\d+,?/g, ''), live);
    await check(h, 'swiped back');
    h.done();
});

test('a first reply that jumps over the date applies the start state as of the date: durations count from it, as when two replies get there', async () => {
    for (const [set, days, left] of [['unrest@Highmark: 2 days', 4, false], ['unrest@Highmark: 10 days', 4, true], ['unrest@Highmark: 10 days', 40, false]]) {
        const made = [];
        for (const split of [false, true]) {
            const h = await host({ pack: packWith({ set: [set] }) });
            await setClock(h, 611, 9, 30);
            if (split) await play(h);
            await play(h, [`! time +${days}d`]);
            assert.equal(Boolean(unrest(h)), left, `${set} +${days}d split ${split}`);
            assert.ok(fact(h));
            assert.equal(fact(h).day, dailyOf(h).prologue, 'dated on the start date');
            assert.equal(dailyOf(h).start, dailyOf(h).prologue);
            made.push(unrest(h) ? [unrest(h).since, unrest(h).fadesAt] : null);
            await check(h, 'jump');
            h.done();
        }
        assert.deepEqual(made[0], made[1]);
        if (left) assert.equal(made[0][0], Math.floor(made[0][0] / 1440) * 1440);
    }
});

test('a first step that lands past the date steps the days from it: an event due just after the start still fires', () => {
    const levy = { id: 'levy', kind: 'one-off', certainty: 'set-in-motion', where: ['Highmark Empire'], window: { after: 'start', within: '1 day' }, ends_when: 'instant', summary: 'levy' };
    const w = made({ startWorld: { set: ['grain-dear@Valegard'], facts: [] }, events: [levy] });
    const out = runDays({ world: w, today: 104, seed: 'a', holdUntil: 100 });
    assert.ok(out.daily.events.levy.fired >= 100 && out.daily.events.levy.fired <= 101, JSON.stringify(out.daily.events.levy));
    assert.equal(out.daily.day, 104);
});

test('a delete that leaves the crossing as it was plans no world step again: the later replies keep what they recorded', async () => {
    const h = await host({ pack: packWith({ set: ['unrest@Highmark: 10 days'] }) });
    await setClock(h, 611, 9, 20);
    await play(h);
    await play(h, ['! time +1d']);
    const early = lastIndex(h);
    await play(h, ['! time +1d']);
    await play(h, ['! time +14d']);
    await play(h, ['! time +1d']);
    const stored = () => h.sdk.receipts().filter(entry => entry.receipt.type === 'chronicle.world.daily').slice(-2).map(entry => entry.receipt.summary);
    const made = { receipts: stored(), unrest: unrest(h) };
    // A tempo changed since would make a step planned again come out another way.
    h.settings.set('story-director', 'chronicle.tempo', '4');
    await h.st.deleteMessage(early);
    assert.deepEqual({ receipts: stored(), unrest: unrest(h) }, made);
    assert.equal(h.turn.problems().some(problem => problem.code === 'REPLANNED'), false, JSON.stringify(h.turn.problems()));
    await check(h, 'kept');
    h.done();
});
