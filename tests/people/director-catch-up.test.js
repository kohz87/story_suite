// The catch-up after a long skip on the real host (director/catch-up.js): the reply after a jump of a month or more is told, once, in the world pulse's place,
// to let the time show (someone you know moved on, news of the region, what {{user}}'s life built up); a week is nothing; a swipe, a delete and a rebuild
// give the same. A made-up secret's clue wait counts the skip (notebook/clues.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { livesSuite } from './helpers/lives-suite.js';
import { clueSuite } from './helpers/clue-suite.js';
import { CLUES } from './helpers/notebook-suite.js';
import { clueWord } from '../../modules/director/notebook/clues.js';
import { catchUp, catchUpLine } from '../../modules/director/catch-up.js';
import { makeCalendar, PRESETS } from '../../modules/time/calendar.js';

const WORLD = /World this reply: [^\n]*/;
const line = s => WORLD.exec(s.tail())?.[0] ?? '';
const caught = s => /passed\. Let it show in passing/.test(line(s));
const USER = 'what You built up in that time, only as the story told it.';
// (everyone met, then nobody here, so the skip's draw has someone to tell of)
const met = async options => {
    const s = await livesSuite({ settings: { 'tracker.maxJump': 2000 }, ...options });
    await s.reply([], ['Oren', 'Temiwa', 'Kest']);
    await s.reply([], []);
    return s;
};
const deleteLast = async s => { await s.host.st.deleteMessage(s.host.store.headIndex()); };

test('a 3-year skip: the next reply names someone who moved on and news that reached here in it, once; swipe, delete and rebuild equal live', async () => {
    const s = await met({ news: true });   // (Let world news reach you on: the ready slice that holds its told marks)
    await s.happen('ev_ferry001', { daysAgo: 1, name: 'A ferry sinks' });
    await s.reply();
    assert.ok(s.ready(), 'the ready slice, made by the request for it');
    await s.pass(1095);
    assert.equal(caught(s), false, 'the skip itself is not told it: its own words wrote the skip');
    // (the line names the newest two by when their news reached here, not the chronicle's order: the mill's, the latest updated, comes first there)
    await s.happen('ev_old00001', { daysAgo: 1200, name: 'The old keep burns' });
    await s.happen('ev_mill0001', { daysAgo: 500, name: 'The river mill is sold', updated: s.minutes() });
    await s.happen('ev_lantern1', { daysAgo: 200, name: 'The Lantern bridge falls · June 1, 1200' });
    await s.happen('ev_salt0001', { daysAgo: 20, name: 'Salt prices double' });
    await s.reply();
    const first = line(s);
    assert.match(first, /^World this reply: About 3 years have passed\. Let it show in passing, nothing explained: (Oren|Temiwa|Kest) has moved on \(their goal, "[^"]+", (has come closer|has met a setback|is reached)\); news of the region \(Salt prices double; The Lantern bridge falls\); what You built up in that time, only as the story told it\.$/);
    const toldNews = () => Object.keys(s.marks()).filter(id => s.marks()[id].s === 'told').sort();
    assert.deepEqual(toldNews(), ['ev_lantern1', 'ev_salt0001'], 'the news named is marked told, not asked for again');
    const told = JSON.stringify(s.lv().told);
    assert.equal(Object.keys(s.lv().told).length, 1, 'the person named is marked told');
    assert.deepEqual([s.pulse().at(-1).kind, s.pulse().at(-1).caught], ['SKIP', 1]);
    assert.equal(s.host.sdk.query('pulse.view', {})?.now?.text, 'time jumped ahead: the time since was told in one line');
    await s.swipe([]);
    assert.equal(line(s), first, 'a swipe tells the same');
    assert.equal(JSON.stringify(s.lv().told), told);
    assert.deepEqual(toldNews(), ['ev_lantern1', 'ev_salt0001']);
    assert.ok(s.same());
    await s.reply();
    assert.equal(caught(s), false, 'once');
    await deleteLast(s);
    await deleteLast(s);
    assert.deepEqual(s.lv().told, {}, 'deleting the reply takes its mark back');
    assert.deepEqual(toldNews(), [], 'and the news marks');
    assert.ok(s.same());
    assert.deepEqual(s.problems(), []);
});

test('a month skip without background lives: the time, news of the region and {{user}}\'s life; a week or 29 days: nothing', async () => {
    const s = await met({ lives: false });
    for (const days of [7, 29]) {
        await s.pass(days);
        await s.reply();
        assert.equal(caught(s), false, `${days} days`);
    }
    await s.pass(30);
    await s.reply();
    assert.equal(line(s), `World this reply: About a month has passed. Let it show in passing, nothing explained: news of the region; ${USER}`);
    assert.ok(s.same());
});

test('a quiet scene holds it; a step written before catch-ups (no catchup: 1) tells nothing', async () => {
    const s = await met({ lives: false });
    await s.host.sdk.command('director.pulse.quiet', { on: true });
    await s.pass(60);
    await s.reply();
    assert.equal(caught(s), false, 'quiet');
    await s.host.sdk.command('director.pulse.quiet', { on: false });
    const ctx = { read: name => s.host.head().domains[name], draft: () => ({}) };
    const tools = payload => ({ ctx, query: (name, args) => s.host.sdk.query(name, args), payload, at: 0, clock: s.minutes(), jump: 400 * 1440, tell: true, max: 400 });
    assert.equal(catchUp(tools({})), null, 'a step from before');
    assert.match(catchUp(tools({ catchup: 1 })).line, /^About a year has passed\./);
    assert.equal(catchUp({ ...tools({ catchup: 1 }), jump: 30 * 1440 - 1 }), null, 'under a month');
    assert.equal(catchUpLine({ from: 0, to: 400 * 1440 }, 400).startsWith('About a year has passed.'), true);
    assert.equal(catchUpLine({ from: 0, to: 70 * 1440 }, 400).startsWith('About 2 months have passed.'), true);
    const long = catchUpLine({ from: 0, to: 3 * 365 * 1440, person: { name: 'Oren', goal: 'x'.repeat(80).replace(/x{8}/g, 'copy the '), how: 'done' }, news: ['A'.repeat(48), 'B'.repeat(48)] }, 330);
    assert.ok(long.length <= 330, long);
});

test('secrets ripen: after a skip of a month or more, a made-up secret\'s clue 2 does not wait six replies; the mark goes with the reply', async () => {
    const s = await clueSuite({ signs: {} });
    const key = await s.make();
    await s.say([]);
    assert.ok(s.line().includes(CLUES[0]), 'clue 1');
    const first = s.book().clues[`${key}#1`];
    await s.say(['~ time +35d']);
    await s.say([]);
    assert.equal(s.book().skip, s.now().turn, 'the catch-up reply marks the count');
    assert.ok(s.line().includes('About a month has passed.'));
    const head = s.host.head();
    const now = head.domains.ready.now[0];
    const ctx = { read: name => head.domains[name], draft: () => ({}), ifThere: () => {} };
    const tools = payload => ({ ctx, query: (name, args) => s.host.sdk.query(name, args), payload, at: now.at, kind: 'CLUE' });
    assert.ok(now.turn - first < 6);
    assert.equal(clueWord(tools({ clues: 1, talk: 1, catchup: 1 }))?.of, `${key}#2`, 'the skip ended the wait');
    assert.equal(clueWord(tools({ clues: 1, talk: 1 })), null, 'a step from before waits its six replies');
    const seen = [];
    for (let i = 0; i < 3; i += 1) { await s.say([]); seen.push(s.line().includes(CLUES[1])); }
    assert.ok(seen.includes(true), `clue 2 within three replies after the catch-up: ${seen}`);
    assert.ok(s.same());
    for (let i = 0; i < 4; i += 1) await s.host.st.deleteMessage(s.host.store.headIndex());
    assert.equal(s.book().skip, undefined, 'deleting the catch-up reply takes the mark back');
    assert.ok(s.same());
    assert.deepEqual(s.problems(), []);
});

test('two skips: deleting the first catch-up from the middle, or the reply the secret was made after, leaves the second\'s mark; rebuild equals live', async () => {
    for (const drop of ['first', 'made']) {
        const s = await clueSuite({ signs: {} });
        await s.make();
        const made = s.host.store.headIndex();
        await s.say(['~ time +35d']);
        await s.say([]);
        const first = s.host.store.headIndex();
        await s.say([]);
        await s.say(['~ time +40d']);
        await s.say([]);
        const second = s.now().turn;
        assert.equal(s.book().skip, second);
        await s.host.st.deleteMessage(drop === 'first' ? first : made);
        assert.ok(s.same(), drop);
        assert.deepEqual(s.problems(), [], drop);
        if (drop === 'first') assert.equal(s.book().skip, s.now().turn, 'the second catch-up\'s count, as it is read after the delete');
    }
});

test('clue 1 of someone seen once comes after a skip; a quiet scene holds the line but the skip still counts', async () => {
    const s = await clueSuite({ signs: {}, bram: { seenCount: 1 } });
    await s.make();
    for (let i = 0; i < 3; i += 1) { await s.say([]); assert.equal(s.line().includes(CLUES[0]), false, 'seen once: clue 1 waits'); }
    await s.say(['~ time +45d']);
    await s.host.sdk.command('director.pulse.quiet', { on: true });
    await s.say([]);
    assert.equal(caught(s), false, 'quiet');
    assert.equal(s.book().skip, s.now().turn);
    await s.host.sdk.command('director.pulse.quiet', { on: false });
    const seen = [];
    for (let i = 0; i < 3; i += 1) { await s.say([]); seen.push(s.line().includes(CLUES[0])); }
    assert.ok(seen.includes(true), `clue 1 after the skip: ${seen}`);
    assert.ok(s.same());
    assert.deepEqual(s.problems(), []);
});

test('the years are the chat calendar\'s: three 360-day years read 3 years, a Gregorian month and a day 1 month; the line keeps {{user}} for the host', () => {
    const thirty = makeCalendar(PRESETS.custom30);
    const [from, to] = [593, 596].map(year => thirty.toAbs({ year, month: 8, day: 2, minutes: 600 }));
    assert.equal(to - from, 3 * 360 * 1440);
    const query = name => (name === 'director.calendar' ? PRESETS.custom30 : []);
    const ctx = { read: () => undefined, draft: () => ({}) };
    const out = catchUp({ ctx, query, payload: { catchup: 1 }, at: 9, clock: to, jump: to - from, tell: true, max: 400 });
    assert.equal(out.line, 'About 3 years have passed. Let it show in passing, nothing explained: news of the region; what {{user}} built up in that time, only as the story told it.');
    assert.match(catchUpLine({ from: from + 1, to, calendar: thirty }, 400), /^About 2 years have passed\./, 'a minute short of three years');
    const greg = makeCalendar(PRESETS.gregorian);
    const jan = greg.toAbs({ year: 1200, month: 0, day: 31 });
    assert.match(catchUpLine({ from: jan, to: jan + 31 * 1440, calendar: greg }, 400), /^About a month has passed\./);
    assert.match(catchUpLine({ from: greg.toAbs({ year: 1200, month: 0, day: 1 }), to: greg.toAbs({ year: 1203, month: 0, day: 1 }), calendar: greg }, 400), /^About 3 years have passed\./);
});

test('the World pulse off for forty one-day replies, then on: no catch-up and no skip mark; a real skip after it is caught up', async () => {
    const s = await clueSuite({ signs: {} });
    await s.make();
    await s.say([]);
    assert.ok(Number.isSafeInteger(s.entry().clock), 'a step with the clock set before the pulse goes off');
    await s.set('pulse.mode', 'off');
    for (let i = 0; i < 40; i += 1) await s.say(['~ time +1d']);
    await s.set('pulse.mode', 'lively');
    for (let i = 0; i < 2; i += 1) {
        await s.say([]);
        assert.equal(caught(s), false, `reply ${i + 1} after the pulse is back`);
        assert.equal(s.book().skip, undefined, 'no skip mark');
    }
    await s.say(['~ time +35d']);
    await s.say([]);
    assert.ok(caught(s), 'the reply after a real skip');
    assert.equal(s.book().skip, s.now().turn);
    assert.ok(s.same());
    assert.deepEqual(s.problems(), []);
});
