// The prologue start (rule mark `prologueStart`) on the real host: a chat whose clock the reader set back before the world's start date holds `start.world` until the clock
// first reaches that date, and holds back the cast not yet born. A chat begun on the date, and a chat without the mark, are as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { castPlans } from '../../../../modules/cast/cast/index.js';
import { runDays } from '../../../../modules/world/daily/step.js';
import { KEY } from '../../../../core/persist/carrier.js';
import { agrees, chronicle, dailyOf, newHost, reply, world as snapshot } from './daily-host.helpers.js';
import { world } from './helpers.js';

const person = (id, name, birthday) => ({ id, name, kind: 'companion', ...(birthday ? { birthday } : {}), history: `${name} lives here.`, look: 'plain', start: { place: 'Highmark', goal: `${name} wants quiet` } });
const PACK = JSON.stringify({
    id: 'prologue', version: '1.0.0', name: 'Prologue', format: 4, kind: 'world', requires: { suite: '^0.1' },
    content: {
        start: { date: { year: 611, month: 10, day: 1, hour: 7 }, world: { set: ['unrest@Highmark'], facts: ['early-flood'] } },
        places: [{ name: 'Highmark', region: 'The March', x: 0, y: 0, kind: 'town' }],
        conditions: [{ name: 'unrest', scope: 'place', fades: 'until cleared', means: 'Crowds in the streets.' }],
        cast: [person('elder', 'Marta', '4 5, 570'), person('child', 'Pim', 'June 9, 601'), person('ageless', 'Wisp'), person('dated', 'Corin', '3 2')],
    },
});

const TAIL = 'story_suite_tail_1';
const tail = host => host.st.promptLog.filter(entry => entry.key === TAIL && entry.value).at(-1)?.value ?? '';
const here = host => tail(host).split('\n').find(line => line.startsWith('[People here]')) ?? '';
const setClock = async (host, year, month, day) => {
    const result = await host.sdk.command('director.clock', { year, month, day, minutes: 480 });
    assert.equal(result.ok, true, result.message);
};
const play = async (host, lines = []) => { castPlans.clear(); await host.send('Go on.', reply('The day passes.', ['~ place Highmark', ...lines])); };
const met = (host, id) => Boolean(host.head().domains.cast.people[`prologue:${id}`]?.met);
const started = host => Boolean(chronicle(host).conditions?.['unrest@Highmark']);
const check = async (host, label) => { assert.deepEqual(host.store.problems(), [], label); await agrees(host, label); };
const host4 = () => newHost(true, {}, undefined, PACK);

test('a chat begun on the world\'s date starts as before: the start state with the first reply, nothing held, everyone born is there', async () => {
    const host = await host4();
    await play(host);
    assert.ok(started(host));
    assert.ok(dailyOf(host).facts['early-flood']);
    assert.equal('held' in dailyOf(host), false);
    assert.equal(host.sdk.receipts().some(item => item.receipt.replan?.payload?.holdUntil !== undefined), false, 'the step is asked as it was');
    await play(host);
    for (const name of ['Marta', 'Pim']) assert.match(here(host), new RegExp(name), name);
    await check(host, 'on the date');
    host.done();
});

test('a clock set 12 years back: no start conditions until the date, and someone not born yet appears only after being born', async () => {
    const host = await host4();
    await setClock(host, 599, 10, 1);
    await play(host);
    assert.equal(started(host), false);
    assert.equal(dailyOf(host).facts['early-flood'], undefined);
    assert.ok(Number.isInteger(dailyOf(host).held));
    assert.equal(host.head().domains.cast.prologue, true);
    await play(host);
    await play(host);
    await play(host);
    // Met (one a reply) or still named on the People here line: everyone born, everyone with no birth year.
    for (const [id, name] of [['elder', 'Marta'], ['ageless', 'Wisp'], ['dated', 'Corin']]) assert.ok(met(host, id) || here(host).includes(name), `${name}: with no birth year past, never held back`);
    assert.equal(met(host, 'child'), false);
    assert.doesNotMatch(tail(host), /Pim/);
    assert.equal(host.sdk.query('director.cast', { named: 'Pim' }).some(item => item.name === 'Pim'), false, 'nor by name');
    await play(host, ['+ present Pim']);
    assert.equal(host.head().domains.cast.people['prologue:child'].met, null, 'the story naming them does not meet them either');
    await play(host, ['- present Pim']);
    await check(host, 'prologue');

    await setClock(host, 601, 6, 8);
    await play(host);
    await play(host);
    assert.doesNotMatch(tail(host), /Pim/, 'the day before the birth');
    await setClock(host, 601, 6, 9);
    await play(host);
    await play(host);
    assert.ok(met(host, 'child') || here(host).includes('Pim'), 'born: offered from that day');
    assert.equal(started(host), false);
    await check(host, 'born');

    await setClock(host, 611, 9, 29);
    await play(host);
    assert.equal(started(host), false, 'two days short');
    await play(host, ['! time +1d']);
    assert.equal(started(host), false, 'one day short');
    await play(host, ['! time +1d']);
    assert.ok(started(host), 'the start date');
    assert.ok(dailyOf(host).facts['early-flood']);
    assert.equal('held' in dailyOf(host), false);
    assert.equal(chronicle(host).conditions['unrest@Highmark'].why, 'the story begins so');
    const crossed = snapshot(host).replace(/"rev":\d+,?/g, '');
    await check(host, 'arrived');

    await host.swipe(reply('Again.', ['~ place Highmark', '! time +1d']));
    assert.equal(snapshot(host).replace(/"rev":\d+,?/g, ''), crossed, 'a swipe of the crossing reply');
    await host.swipe(reply('Short of it.', ['~ place Highmark', '! time +1h']));
    assert.equal(started(host), false, 'a swipe that stays short of the date takes the start state back');
    assert.ok(Number.isInteger(dailyOf(host).held));
    await check(host, 'swiped short');
    await play(host, ['! time +2d']);
    assert.ok(started(host));
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    assert.ok(started(host));
    await check(host, 'Re-read of the crossing reply');
    await host.st.deleteMessage(2);
    assert.ok(started(host), 'a middle delete keeps the later record');
    await check(host, 'middle delete');
    host.done();
});

test('one jump past the date applies the start state in that reply, also a jump longer than the days that are stepped', async () => {
    for (const year of [606, 590]) {
        const host = await host4();
        await setClock(host, year, 1, 1);
        await play(host);
        await setClock(host, 612, 1, 1);
        await play(host);
        assert.ok(started(host), String(year));
        assert.equal('held' in dailyOf(host), false);
        await agrees(host, `jump from ${year}`);
        host.done();
    }
});

test('a chat without the mark keeps the old way: the start state at once, nobody held back whatever the year', async () => {
    const host = await host4();
    await host.packs.packs.setEnabled('prologue', false);
    castPlans.clear();
    await host.send('Hello.', 'A quiet road.');
    // An old chat: its first reply's record carries no `prologueStart` mark, and that reply decides for the whole chat.
    const record = host.ctx.chat.findLast(message => !message.is_user).extra[KEY];
    assert.ok(record.rules.includes('prologueStart'));
    record.rules = record.rules.filter(name => name !== 'prologueStart');
    await host.packs.packs.setEnabled('prologue', true);
    await setClock(host, 599, 10, 1);
    await play(host);
    assert.ok(started(host));
    assert.equal('held' in dailyOf(host), false);
    assert.equal('prologue' in host.head().domains.cast, false);
    for (let n = 0; n < 4; n += 1) await play(host);
    assert.ok(met(host, 'child') || here(host).includes('Pim'), 'as before: not held back');
    host.done();
});

test('the step itself: held in its state, the `start` anchor counts from the day the world begins', () => {
    const levy = { id: 'levy', kind: 'one-off', certainty: 'set-in-motion', where: ['Highmark Empire'], window: { after: 'start', within: '1 day' }, ends_when: 'instant', summary: 'levy' };
    const w = world({ startWorld: { set: ['grain-dear@Valegard'], facts: [] }, events: [levy] });
    const first = runDays({ world: w, today: 10, seed: 'a', holdUntil: 100 });
    assert.equal(first.daily.held, 100);
    assert.deepEqual(first.conditions, {});
    const later = runDays({ state: first.daily, table: first.conditions, world: w, today: 99, seed: 'a' });
    assert.equal(later.daily.held, 100);
    assert.equal(later.daily.events.levy?.fired, undefined, 'nothing counts from the start before it');
    const there = runDays({ state: later.daily, table: later.conditions, world: w, today: 104, seed: 'a' });
    assert.equal(there.daily.held, undefined);
    assert.equal(there.daily.start, 100);
    assert.ok(there.conditions['grain-dear@Valegard']);
    assert.ok(there.daily.events.levy.fired >= 100);
    const plain = runDays({ world: w, today: 100, seed: 'a', holdUntil: 100 });
    assert.equal('held' in plain.daily, false, 'on the date nothing is held');
});
