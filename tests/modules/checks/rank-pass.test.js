// The rule mark rankTasks (owner, 20 Dec), pure parts: the seven task levels and their numbers, an older word read as its level, a number's level,
// the default difficulty as the adept level, the pass without a roll below the roller's rank, the Expert failure, and the practice it pays.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVEL_WORDS, dcOf, levelOf } from '../../../modules/checks/difficulty.js';
import { numbersFor, numbersOf } from '../../../modules/checks/numbers-read.js';
import { EXPERT_FAILURE, expertFailed, passesUnrolled, unrolledText } from '../../../modules/checks/rank-pass.js';
import { practiceGain } from '../../../modules/skills/gain.js';
import { entryOf, eventsOf } from '../../../modules/world/chronicle/days/facts.js';

const numbers = numbersFor({}, null, true, true);

test('the task levels default to novice 5 … legend 23, and the default difficulty is the adept level only under the mark', () => {
    assert.deepEqual(LEVEL_WORDS, ['novice', 'apprentice', 'adept', 'expert', 'master', 'grandmaster', 'legend']);
    assert.deepEqual(numbers.levels, [5, 8, 11, 14, 17, 20, 23]);
    assert.equal(numbers.defaultDc, 11);
    assert.equal(numbersFor({}, null, true).defaultDc, 14, 'without the mark: the default difficulty as before');
    assert.deepEqual(numbersFor({ levelAdept: 12 }, null, true, true).defaultDc, 12, 'the adept level follows its setting');
    assert.deepEqual(numbers.words, numbersOf({}).words, 'the words stay (Strain reads them)');
});

test('a level word is its number; an older word reads as its level; a number and an unknown word as before', () => {
    const read = word => dcOf(word, numbers, true, true);
    assert.deepEqual(LEVEL_WORDS.map(read), [5, 8, 11, 14, 17, 20, 23]);
    assert.deepEqual(['easy', 'fair', 'normal', 'hard', 'very hard', 'Near  Impossible'].map(read), [5, 8, 11, 14, 17, 20]);
    assert.deepEqual([read('dc 16'), read(9), read('impossible'), read('41')], [16, 9, null, null]);
    assert.equal(dcOf('legend', numbers, true), null, 'without the mark a level word is no difficulty');
    assert.equal(dcOf('hard', numbers, true), 16, 'without the mark an older word keeps its own number');
});

test('the level of a difficulty: a word by name, a number by the highest level it reaches, never below novice', () => {
    assert.deepEqual(LEVEL_WORDS.map(word => levelOf(word, numbers.levels)), [0, 1, 2, 3, 4, 5, 6]);
    assert.deepEqual(['easy', 'near impossible'].map(word => levelOf(word, numbers.levels)), [0, 5]);
    assert.deepEqual([1, 5, 7, 8, 13, 14, 22, 23, 40].map(dc => levelOf(dc, numbers.levels)), [0, 0, 0, 1, 2, 3, 5, 6, 6]);
    assert.equal(levelOf('12', numbers.levels), 2);
    assert.equal(levelOf('tough', numbers.levels), null);
});

test('only a task below the roller\'s rank passes without a roll, never a contested one, and no rank is Novice', () => {
    assert.equal(passesUnrolled({ level: 1, rank: 2, contested: false }), true);
    assert.equal(passesUnrolled({ level: 2, rank: 2, contested: false }), false, 'at their own rank it rolls');
    assert.equal(passesUnrolled({ level: 3, rank: 2, contested: false }), false);
    assert.equal(passesUnrolled({ level: 0, rank: 6, contested: true }), false, 'vs: always rolls');
    assert.equal(passesUnrolled({ level: 0, rank: null, contested: false }), false, 'no skill: a Novice, and nothing is below novice');
    assert.equal(passesUnrolled({ level: null, rank: 3, contested: false }), false, 'no level (no mark): it rolls');
    assert.equal(unrolledText(2, 1), 'Adept: passes without a roll (apprentice task).');
});

test('a failure is an Expert one from Expert rank up; the narrator\'s line is the owner\'s wording', () => {
    assert.deepEqual([2, 3, 6].map(rank => expertFailed('failure', rank)), [false, true, true]);
    assert.deepEqual(['at a cost', 'success'].map(band => expertFailed(band, 4)), [false, false]);
    assert.equal(expertFailed('failure', null), false);
    assert.equal(EXPERT_FAILURE, 'When someone of Expert rank or above fails, it is never a clumsy or beginner\'s mistake: the task, the foe or the conditions beat them.');
});

test('the practice under the mark: a pass without a roll is trivial, a success above the adept level hard, a rolled novice task an ordinary success', () => {
    const gain = (band, dc, unrolled = false) => practiceGain({ band, dc, unrolled }, numbers, true, true);
    assert.equal(gain('success', 8, true), numbers.practice.trivial);
    assert.equal(gain('success', 5), numbers.practice.success, 'a rolled novice task is no trivial one');
    assert.equal(gain('success', 11), numbers.practice.success);
    assert.equal(gain('success', 14), numbers.practice.hardSuccess);
    assert.equal(gain('failure', 14), numbers.practice.failure);
    assert.equal(practiceGain({ band: 'success', dc: 8 }, numbersOf({}), true), numbers.practice.trivial, 'without the mark: below the easy word, trivial as before');
});

test('the Expert line is told once, under [Happened]: a day\'s facts keep the result without it', () => {
    const summary = `You try Archery (Expert): d20 3 +8 = 11 against 40, a failure. ${EXPERT_FAILURE} You were Spent: the failure cost a wound (already counted).`;
    const receipts = [{ type: 'capture.check', rev: 2, narrate: true, summary }];
    const kept = 'You try Archery (Expert): d20 3 +8 = 11 against 40, a failure. You were Spent: the failure cost a wound (already counted).';
    assert.deepEqual(eventsOf(receipts), [kept]);
    assert.deepEqual(entryOf(receipts).happened.map(item => item.text), [kept]);
});

test('a pre-roll list with two Expert failures: neither copy of the line reaches the day\'s facts', () => {
    const one = 'You try Archery (Expert): d20 3 +8 = 11 against 40, a failure.';
    const two = 'Wren tries Lore (Master): d20 2 +10 = 12 against 40, a failure.';
    const receipts = [{ type: 'assist.precheck', rev: 2, narrate: true, summary: `${one} ${EXPERT_FAILURE} ${two} ${EXPERT_FAILURE}` }];
    assert.deepEqual(eventsOf(receipts), [`${one} ${two}`]);
});
