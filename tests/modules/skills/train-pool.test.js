// The pool of a time skip and its split (skills/train-pool.js), and the stop at Expert (progress.js `stop`): the owner's table of 22 Dec, the boundaries, unequal sessions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRAIN_STOP, shortSkip, skipPays } from '../../../modules/skills/train-pool.js';
import { progressStep } from '../../../modules/skills/progress.js';
import { numbersOf } from '../../../modules/checks/numbers-read.js';

const NUMBERS = numbersOf(null);
const RULE = NUMBERS.training;
const five = days => skipPays(days, [days, days, days, days, days], RULE);
const sum = list => list.reduce((all, each) => all + each, 0);

test('the owner\'s table: 90 days five skills 6 each, a year 122 (120 by a 360-day year), three years 360, a week 1 each', () => {
    assert.deepEqual(RULE, { month: 10, most: 360 });
    assert.deepEqual(five(90), [6, 6, 6, 6, 6]);
    assert.deepEqual([sum(five(365)), sum(five(360)), sum(five(1095)), sum(five(5000))], [122, 120, 360, 360]);
    assert.deepEqual(five(7), [1, 1, 1, 1, 1]);
});

test('the boundaries: 6 days pay 1 in all, 7 days 1 each at least, 30 days 10, the cap', () => {
    assert.deepEqual([shortSkip(6), shortSkip(7)], [true, false]);
    assert.deepEqual(skipPays(6, [2, 9, 9], RULE), [0, 1, 0], 'the skill trained most, a tie to the earlier line');
    assert.deepEqual(skipPays(0, [1, 1], RULE), [1, 0], 'no time passed');
    assert.deepEqual(skipPays(7, [7], RULE), [2]);
    assert.deepEqual(skipPays(30, [30], RULE), [10]);
    assert.deepEqual([skipPays(1079, [900], RULE), skipPays(1080, [900], RULE), skipPays(1081, [900], RULE)], [[360], [360], [360]]);
    assert.deepEqual(skipPays(1050, [900], RULE), [350]);
});

test('unequal sessions split in proportion, largest remainder first, never past the pool except by the minimum', () => {
    assert.deepEqual(skipPays(90, [60, 30], RULE), [20, 10]);
    assert.deepEqual(skipPays(30, [10, 10, 10], RULE), [4, 3, 3]);
    assert.deepEqual(skipPays(30, [30, 1, 1], RULE), [8, 1, 1], 'a small share is lifted to 1 inside the pool');
    assert.deepEqual(skipPays(90, [200, 100], RULE), [20, 10], 'raw sessions, more than the days passed too');
    assert.deepEqual(skipPays(3, [5, 20], RULE), [0, 1], 'under a week too');
    assert.deepEqual(skipPays(90, [Number.MAX_SAFE_INTEGER, 1e6, 1], RULE), [15, 14, 1], 'a silly count is bounded');
    for (let days = 7; days < 1300; days += 13) for (const sessions of [[1000, 2000, 3000], [5000, 400, 400, 400, 900], [700, 700, 700, 700, 700, 700, 700], [days * 9, 900]]) {
        const pays = skipPays(days, sessions, RULE);
        assert.ok(pays.every(each => Number.isInteger(each) && each >= 1));
        assert.equal(sum(pays), Math.max(sessions.length, Math.min(360, Math.round(days / 3))), `${days}: ${sessions}`);
    }
});

test('no skill is paid more points than its sessions, and what that cuts goes to nobody', () => {
    assert.deepEqual(skipPays(1095, [3], RULE), [3], 'three sessions in three years');
    assert.deepEqual(skipPays(1095, [1], RULE), [1], 'a line without sessions');
    assert.deepEqual(skipPays(90, [20, 10], RULE), [20, 10]);
    assert.deepEqual(skipPays(90, [10, 5], RULE), [10, 5], '20 and 10 of the pool, cut to the sessions');
    assert.deepEqual(skipPays(90, [1, 1, 1], RULE), [1, 1, 1]);
});

test('what the skip already paid is taken off: the rest shares what is left, at least 1 each from a week up, nothing under a week', () => {
    assert.deepEqual(skipPays(90, [90, 90], RULE, 20), [5, 5]);
    assert.deepEqual(skipPays(90, [9, 9], RULE, 30), [1, 1]);
    assert.deepEqual(skipPays(5, [5], RULE, 1), [0]);
});

test('the stop at Expert: from Adept, at Expert, full, and above; without a stop as before', () => {
    const step = (rank, progress, points) => progressStep({ rank, progress }, points, NUMBERS, TRAIN_STOP);
    assert.deepEqual(step(2, 95, 360), { rank: 3, progress: 99, gained: 104, rankUp: 'Expert', asked: 324, stopped: true });
    assert.deepEqual(step(3, 90, 100), { rank: 3, progress: 99, gained: 9, rankUp: null, asked: 75, stopped: true });
    assert.deepEqual(step(3, 99, 10), { rank: 3, progress: 99, gained: 0, rankUp: null, asked: 8, stopped: true });
    assert.deepEqual(step(4, 20, 10), { rank: 4, progress: 20, gained: 0, rankUp: null, asked: 6, stopped: true });
    assert.deepEqual(step(0, 0, 10), { rank: 0, progress: 10, gained: 10, rankUp: null, asked: 10 });
    assert.deepEqual(progressStep({ rank: 3, progress: 99 }, 10, NUMBERS), { rank: 4, progress: 7, gained: 8, rankUp: 'Master' });
});
