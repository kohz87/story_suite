// `+ downtime`: what a time skip pays, who it pays, how it fades, and when it pays nothing (hand-made ctx: chosen clocks).
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDowntime } from '../src/module-parts/kinds/downtime.js';
import { downtimePay, preyOf } from '../src/rules/downtime.js';
import { SID, astra, fakeCtx, line, run, sliceOf } from './helpers/fake-ctx.js';
import { withFoes } from './helpers/foes.js';

const DAY = 1440;
const START = 100 * DAY;
const step = (extra = {}) => [{ index: 1, receipt: { type: 'textRpg.dice', data: { list: [10, 10, 10], floor: 0, clock: START, ...extra } } }];
const wait = (labels = {}, { slice = sliceOf([astra()], null), days = 7, minutes = days * DAY, dice = {}, rules = ['downtimeXp'], text = 'hunting', receipts = step(dice), time = START + minutes } = {}) => {
    const ctx = fakeCtx(slice, { rules, receipts, time });
    const done = run(applyDowntime, ctx, line('downtime', 'Party', text, labels));
    return { done, slice, ctx, xp: slice.members.ac_astra001?.xp, said: done.result?.summary, data: done.result?.data };
};
const veteran = xp => sliceOf([astra({ xp })], null);

test('a week of common prey at level 1: 5 xp a day, no roll needed, and the receipt says so', () => {
    const got = wait({ days: '7', prey: 'common' });
    assert.equal(got.xp, 35);
    assert.equal(got.said, 'Downtime: 7 days hunting (common, even): 35 xp.');
    assert.deepEqual(got.data, { amount: 35, days: 7, prey: 'common', levels: 0 });
    assert.deepEqual(got.slice.dice, {}, 'no dice record is made');
});

test('the days are the whole days the clock moved; days: only lowers them; at most 60', () => {
    assert.equal(wait({ days: '30' }, { days: 3 }).xp, 15, 'never more than the clock moved');
    assert.equal(wait({ days: '2' }, { days: 7 }).xp, 10);
    assert.equal(wait({ days: '2 days' }, { days: 7 }).xp, 10);
    for (const bad of ['', 'a while', '-3', '2.5']) assert.equal(wait({ days: bad }).xp, 35, `"${bad}": the clock's days`);
    assert.equal(wait({}, { minutes: 3 * DAY - 1 }).xp, 10, 'whole days only');
    assert.equal(wait({ days: '500' }, { days: 400 }).data.days, 60);
});

test('no days, no pay, and each reason is said', () => {
    assert.equal(wait({}, { minutes: DAY - 1 }).said, 'Downtime: 0 days: the clock did not move.');
    assert.equal(wait({}, { days: -2 }).said, 'Downtime: 0 days: the clock did not move.', 'a clock set back');
    assert.equal(wait({}, { receipts: step({ clock: undefined }) }).said, 'Downtime: 0 days: there is no story clock.');
    assert.equal(wait({}, { time: null }).said, 'Downtime: 0 days: there is no story clock.');
    assert.equal(wait({}, { receipts: [] }).said, 'Downtime: 0 days: there is no story clock.', 'no dice step');
    const asked = wait({ days: '0' });
    assert.deepEqual([asked.said, asked.xp], ['Downtime: 0 days: the line asked for none.', 0]);
});

test('prey: beneath pays half, far beneath nothing, never more than even; above trained counts as trained, unknown as common', () => {
    assert.deepEqual(['elite', 'monster', 'legend', 'TRAINED', 'vermin', 'dragon', ''].map(preyOf), ['trained', 'trained', 'trained', 'trained', 'vermin', 'common', 'common']);
    const half = wait({ prey: 'vermin' });
    assert.deepEqual([half.xp, half.said], [18, 'Downtime: 7 days hunting (vermin, beneath): 18 xp.'], '7 × 2.5 = 17.5, rounded once');
    const above = wait({ prey: 'legend' });
    assert.deepEqual([above.xp, above.said], [35, 'Downtime: 7 days hunting (trained, above): 35 xp.']);
    const none = wait({ prey: 'common' }, { slice: veteran(1400) });
    assert.deepEqual([none.xp, none.said], [1400, 'Downtime: 7 days hunting (common, far beneath): 0 xp.']);
});

test('the level is worked out again as the xp comes in, so a long skip fades out', () => {
    const edge = wait({ days: '60' }, { slice: veteran(1300), days: 60 });
    assert.deepEqual([edge.data.amount, edge.xp], [100, 1400], 'level 14: forty days at 2.5 reach level 15, then nothing');
    assert.equal(edge.said, 'Downtime: 60 days hunting (common, beneath to far beneath): 100 xp; Astra reaches level 15.');
    const turn = wait({}, { slice: veteran(300), days: 60 });
    assert.equal(turn.data.amount, 200, 'level 4: twenty days at 5, then forty at 2.5');
    // Skip after skip of common prey from level 1: it stops at level 15 and never passes it.
    const slice = veteran(0);
    const paid = Array.from({ length: 12 }, () => wait({}, { slice, days: 60 }).data.amount);
    assert.deepEqual([paid[0], paid[1], paid.at(-1), slice.members.ac_astra001.xp], [300, 200, 0, 1400]);
});

test('the XP rate of the reply\'s dice step scales it, and the fade follows the scaled xp; the level cap holds', () => {
    assert.equal(wait({}, { dice: { rules: { cap: 99, rate: 200 } } }).xp, 70);
    assert.equal(wait({}, { dice: { rules: { cap: 99, rate: 50 } } }).xp, 17);
    assert.equal(wait({}, { days: 60, slice: veteran(1300), dice: { rules: { cap: 99, rate: 300 } } }).xp, 1405, 'fourteen days at 7.5: the day that crosses level 15 is the last paid');
    assert.equal(wait({}, { slice: veteran(90), dice: { rules: { cap: 1, rate: 100 } } }).xp, 99);
    assert.deepEqual(downtimePay('common', 0, 100, () => 1), { amount: 0, from: 2, to: 2 });
});

test('every member is paid: companions too, the fallen none; the party level is the one the foes ladder uses', () => {
    const mate = astra({ id: 'mate', name: 'Mate', pc: false, companion: { level: 5, strengths: [] } });
    const lost = astra({ id: 'lost', name: 'Lost', pc: false, companion: { level: 40, strengths: [] }, fallen: { how: 'a fall' } });
    const got = wait({ prey: 'common' }, { slice: sliceOf([astra(), mate, lost], null) });
    assert.deepEqual([got.xp, got.slice.members.mate.xp, got.slice.members.lost.xp], [18, 18, 0], 'the level-5 companion makes commons beneath; the fallen count for neither');
});

test('a reply with foes, or with a battle still current, pays no downtime; one long left or long closed does not stop it', () => {
    const standing = withFoes(sliceOf([astra()], null), [['rats', 3, 1]]);
    const on = wait({}, { slice: standing });
    assert.deepEqual([on.xp, on.said, on.data.why], [0, 'Downtime: no xp: a fight is on or was just fought.', 'fight']);
    for (const [left, name] of [[3, 'declared'], [0, 'killed or fled']]) {
        const here = withFoes(sliceOf([astra()], null), [['rats', 3, 1, left]]);
        here.foes.groups.rats.sid = SID;
        assert.equal(wait({}, { slice: here }).xp, 0, `foes of this reply, ${name}`);
    }
    const closed = at => {
        const slice = withFoes(sliceOf([astra()], null), [['rats', 3, 1, 0]]);
        Object.assign(slice.foes.groups.rats, { at, sid: 'sw_before001' });
        return slice;
    };
    assert.equal(wait({}, { slice: closed(START - 60) }).xp, 0, 'closed an hour before the reply began');
    assert.equal(wait({}, { slice: closed(START - 61) }).xp, 35);
    const stale = withFoes(sliceOf([astra()], null), [['rats', 3, 1]]);
    stale.foes.groups.rats.at = START - DAY;
    assert.equal(wait({}, { slice: stale }).xp, 35, 'a group left alone for a day is gone');
});

test('one downtime line a reply, none without the rule mark, and it takes no claim of + xp', () => {
    const first = wait();
    const again = run(applyDowntime, first.ctx, line('downtime', 'Party', 'working', {}));
    assert.deepEqual([again.code, first.slice.members.ac_astra001.xp], ['LIMITED', 35]);
    assert.equal(first.ctx.claim(`xp:${SID}`), true);
    const old = wait({}, { rules: [] });
    assert.deepEqual([old.done.code, old.xp], ['REFUSED', 0]);
});
