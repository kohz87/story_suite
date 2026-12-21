// Background lives on the real host: one draw when a story day passes, what it stores, and that replay gives the same.
import test from 'node:test';
import assert from 'node:assert/strict';
import { folk, livesSuite, person } from './helpers/lives-suite.js';

const draws = s => s.host.store.receipts().filter(item => item.receipt.type === 'director.lives.draw');

test('off: nothing is sent or stored; on: the first reply takes the day and the seed alone', async () => {
    const off = await livesSuite({ lives: false });
    await off.reply([], ['Oren']);
    await off.pass(3, []);
    assert.equal(draws(off).length, 0);
    assert.equal(off.lv(), undefined);
    const s = await livesSuite();
    const [now] = s.lv().now;
    assert.deepEqual([Object.keys(s.lv().rows), now.marks.length, now.seed.length], [[], 1, 12]);
    await s.reply([], ['Oren']);
    assert.equal(draws(s).length, 1, 'the same day draws no more');
});

test('one draw across 1000 days', async () => {
    const s = await livesSuite({ settings: { 'tracker.maxJump': 2000 } });
    await s.reply([], ['Oren', 'Temiwa', 'Kest']);
    await s.reply([], []);
    const { day } = s.lv().now[0];
    await s.pass(1000);
    assert.equal(draws(s).length, 2);
    assert.equal(s.lv().now[0].day, day + 1000);
    assert.equal(s.drawn().length, 3, 'they were all seen on the same day: one group, whose picks the empty groups give it');
    assert.ok(s.same());
    assert.deepEqual(s.problems(), []);
});

test('present, left out, with an open agenda, away: never drawn; the others in turn', async () => {
    const s = await livesSuite({ records: folk([person('Oren', 'copy the old rite'), person('Temiwa', 'find her sister', { withYou: true }), person('Kest', 'buy back the mill'), person('Ilse', 'cure the fever', { lifeState: 'deceased', lifeStateCertainty: 'explicit' }), person('Dace', 'win the race', { leaveOut: true }), person('Bram', 'sell the boat'), person('Nobody', '')]) });
    await s.reply([], ['Oren', 'Temiwa', 'Kest', 'Ilse', 'Dace', 'Bram', 'Nobody']);
    await s.reply(['~ agenda kest-mill: Kest buys the mill back | status: active | people: Kest', '+ away Bram — what they are doing | back: date'], ['Oren']);
    assert.deepEqual(s.host.sdk.query('director.away', {}).filter(row => row.away).map(row => row.name), ['Bram']);
    await s.pass(1);
    for (let i = 0; i < 3; i += 1) await s.pass(1);
    assert.deepEqual(s.drawn(), []);
    await s.reply([], []);
    for (let i = 0; i < 4; i += 1) await s.pass(1);
    assert.deepEqual(s.drawn(), ['oren']);
});

test('first draw\'s reply deleted: later rows stand; swipe and rebuild equal live', async () => {
    const six = folk(['Oren', 'Temiwa', 'Kest', 'Ilse', 'Dace', 'Bram'].map(name => person(name, `the goal of ${name}`)));
    const s = await livesSuite({ records: six, settings: { 'tracker.maxJump': 400 } });
    await s.reply([], ['Oren', 'Temiwa', 'Kest', 'Ilse', 'Dace', 'Bram']);
    await s.reply([], []);
    await s.pass(1);
    await s.pass(1);
    assert.equal(s.drawn().length, 6, 'three a day');
    for (const left of [6, 3]) {   // the reply that only took the day and the seed, then the first that drew
        await s.host.st.deleteMessage(draws(s)[0].index);
        assert.equal(s.drawn().length, left);
        assert.ok(s.same());
    }
    await s.reply();
    assert.equal(s.lv().now[0].day, Math.floor(s.minutes() / 1440), 'the clock went back with the reply, and the draw with it');
    const was = JSON.stringify(s.lv());
    await s.pass(1);
    assert.equal(s.drawn().length, 3);
    assert.notEqual(JSON.stringify(s.lv()), was);
    await s.swipe([]);
    assert.equal(JSON.stringify(s.lv()), was, 'a swipe with no new day takes the draw back');
    assert.ok(s.same());
    assert.deepEqual(s.problems(), []);
});

test('a jump of 300 days deleted again does not keep everyone still for 300 days', async () => {
    const s = await livesSuite({ settings: { 'tracker.maxJump': 400 } });
    await s.reply([], ['Oren', 'Temiwa', 'Kest']);
    await s.reply([], []);
    await s.pass(300);
    await s.reply();
    await s.host.st.deleteMessage(s.host.store.headIndex() - 2);
    await s.reply();
    await s.pass(1);
    assert.equal(s.drawn().length, 3);
    assert.ok(s.same());
    assert.deepEqual(s.problems(), []);
});

test('a Re-read draws again only where the reply had a draw or is the last; while off it keeps what it had', async () => {
    const s = await livesSuite();
    await s.reply([], ['Oren', 'Temiwa', 'Kest']);
    await s.reply([], []);
    await s.pass(1);
    await s.reply();
    const [last] = draws(s).slice(-1);
    const was = JSON.stringify(s.lv().rows);
    s.set('lives.on', false);
    assert.equal((await s.host.turn.reread(last.index)).ok, true);
    assert.equal(JSON.stringify(s.lv().rows), was);
    s.set('lives.on', true);
    await s.reply();
    const count = draws(s).length;
    assert.equal((await s.host.turn.reread(s.host.store.headIndex() - 2)).ok, true);
    assert.equal(draws(s).length, count);
    assert.ok(s.same());
});

test('a draw is small, and no goal is in it', async () => {
    const s = await livesSuite();
    await s.reply([], ['Oren', 'Temiwa', 'Kest']);
    await s.reply([], []);
    await s.pass(1);
    const { receipt } = draws(s).at(-1);
    const size = JSON.stringify(receipt).length;
    assert.ok(size < 1200, `${size} bytes`);
    assert.doesNotMatch(JSON.stringify([receipt, s.lv()]), /rite|sister|mill/);
});
