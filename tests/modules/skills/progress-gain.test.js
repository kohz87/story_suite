import test from 'node:test';
import assert from 'node:assert/strict';
import { numbersFor, numbersOf } from '../../../modules/checks/numbers-read.js';
import { NEXT, progressOf, progressStep, weightOf } from '../../../modules/skills/progress.js';
import { MAX_SESSIONS, lessonPoints, practiceGain, trainPoints } from '../../../modules/skills/gain.js';

const numbers = numbersOf(null);
const row = (rank, progress = 0) => ({ id: 'sk_00000001', name: 'Archery', rank, progress });

test('the weights by rank are the owner numbers, and Legend is 0', () => {
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(rank => weightOf(rank, numbers)), [100, 100, 90, 75, 60, 40, 0]);
    assert.equal(NEXT, 100);
    assert.deepEqual([progressOf(-4), progressOf(150), progressOf(42), progressOf(null)], [0, 99, 42, 0]);
});

test('a gain is weighted and rounded, at least 1 while the weight is above 0', () => {
    assert.equal(progressStep(row(0), 5, numbers).gained, 5);
    assert.equal(progressStep(row(2), 5, numbers).gained, 5);
    assert.equal(progressStep(row(3), 3, numbers).gained, 2);
    assert.equal(progressStep(row(4), 5, numbers).gained, 3);
    assert.equal(progressStep(row(5), 1, numbers).gained, 1);
    assert.equal(progressStep(row(6), 10, numbers).gained, 0);
    assert.equal(progressStep(row(0), 0, numbers).gained, 0);
});

test('progress carries into the next rank, and one large gain can pass several ranks', () => {
    assert.deepEqual(progressStep(row(0, 95), 10, numbers), { rank: 1, progress: 5, gained: 10, rankUp: 'Apprentice' });
    assert.deepEqual(progressStep(row(0), 250, numbers), { rank: 2, progress: 50, gained: 250, rankUp: 'Adept' });
    assert.deepEqual(progressStep(row(0, 40), 3, numbers), { rank: 0, progress: 43, gained: 3, rankUp: null });
});

test('reaching Legend leaves the progress at 0, and Legend takes no more practice', () => {
    const top = progressStep(row(5, 90), 100, numbers);
    assert.deepEqual([top.rank, top.progress, top.rankUp], [6, 0, 'Legend']);
    assert.deepEqual(progressStep(row(6, 0), 50, numbers), { rank: 6, progress: 0, gained: 0, rankUp: null });
});

test('the practice gain without the mark skillsPass: failure, trivial, a hard success above the default, any other success (numbers decide)', () => {
    const old = numbersFor(null, {}, false);
    assert.equal(practiceGain({ band: 'failure', dc: 15 }, old), 3);
    assert.equal(practiceGain({ band: 'success', dc: 9 }, old), 1);
    assert.equal(practiceGain({ band: 'success', dc: 10 }, old), 5, 'easy is not trivial');
    assert.equal(practiceGain({ band: 'success', dc: 15 }, old), 5, 'the default difficulty pays an ordinary success');
    assert.equal(practiceGain({ band: 'great', dc: 14 }, old), 5);
    assert.equal(practiceGain({ band: 'great', dc: 9 }, old), 1);
    assert.equal(practiceGain({ band: 'great', dc: 16 }, old), 10);
    assert.equal(practiceGain({ band: 'at a cost', dc: 17 }, old), 5);
});

test('under skillsPass a great success always pays a hard success, and a success above 14 does (16 and up with the words)', () => {
    assert.equal(practiceGain({ band: 'great', dc: 12 }, numbers, true), 20);
    assert.equal(practiceGain({ band: 'great', dc: 8 }, numbers, true), 20);
    assert.equal(practiceGain({ band: 'success', dc: 16 }, numbers, true), 20);
    assert.equal(practiceGain({ band: 'success', dc: 15 }, numbers, true), 20);
    assert.equal(practiceGain({ band: 'success', dc: 14 }, numbers, true), 10);
    assert.equal(practiceGain({ band: 'success', dc: 9 }, numbers, true), 1);
    assert.equal(practiceGain({ band: 'at a cost', dc: 18 }, numbers, true), 10);
    assert.equal(practiceGain({ band: 'failure', dc: 18 }, numbers, true), 5);
});

test('lessons are 5 times the factor of the threat; training counts sessions up to the days, at least one, at most 60', () => {
    assert.deepEqual([0, 1, 2, 3, 4, 5].map(lessonPoints), [0, 3, 5, 10, 15, 20]);
    assert.equal(lessonPoints(0), 0);
    assert.equal(lessonPoints(2), 5);
    assert.equal(lessonPoints(4), 15);
    assert.deepEqual([trainPoints(5, 3), trainPoints(5, 0), trainPoints(1, 9), trainPoints(100, 100), MAX_SESSIONS], [3, 1, 1, 60, 60]);
});
