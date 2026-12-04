import test from 'node:test';
import assert from 'node:assert/strict';
import { NUMBER_DEFAULTS, NUMBER_SCHEMA, OLD_RANK_DEFAULTS } from '../../../modules/checks/numbers.js';
import { RANK_NAMES, numbersOf, ranksBefore } from '../../../modules/checks/numbers-read.js';

test('the defaults are the agreed numbers: difficulty 15, the words, rank, gear, practice, weight and Strain', () => {
    assert.equal(NUMBER_DEFAULTS.defaultDc, 15);
    assert.deepEqual([NUMBER_DEFAULTS.dcEasy, NUMBER_DEFAULTS.dcFair, NUMBER_DEFAULTS.dcHard, NUMBER_DEFAULTS.dcVeryHard, NUMBER_DEFAULTS.dcNearImpossible], [10, 12, 14, 17, 20]);
    assert.deepEqual(RANK_NAMES, ['Novice', 'Apprentice', 'Adept', 'Expert', 'Master', 'Grandmaster', 'Legend']);
    assert.deepEqual([NUMBER_DEFAULTS.rankNovice, NUMBER_DEFAULTS.rankApprentice, NUMBER_DEFAULTS.rankAdept, NUMBER_DEFAULTS.rankExpert, NUMBER_DEFAULTS.rankMaster, NUMBER_DEFAULTS.rankGrandmaster, NUMBER_DEFAULTS.rankLegend], [2, 3, 4, 5, 6, 7, 8], 'a Novice is better than no skill');
    assert.deepEqual([NUMBER_DEFAULTS.gearCommon, NUMBER_DEFAULTS.gearUncommon, NUMBER_DEFAULTS.gearRare, NUMBER_DEFAULTS.gearEpic, NUMBER_DEFAULTS.gearLegendary], [0, 1, 2, 2, 3]);
    assert.deepEqual([NUMBER_DEFAULTS.practiceTrivial, NUMBER_DEFAULTS.practiceFailure, NUMBER_DEFAULTS.practiceSuccess, NUMBER_DEFAULTS.practiceHardSuccess], [1, 3, 5, 10]);
    assert.deepEqual([NUMBER_DEFAULTS.weightNovice, NUMBER_DEFAULTS.weightApprentice, NUMBER_DEFAULTS.weightAdept, NUMBER_DEFAULTS.weightExpert, NUMBER_DEFAULTS.weightMaster, NUMBER_DEFAULTS.weightGrandmaster], [100, 100, 80, 60, 40, 20]);
    assert.deepEqual([NUMBER_DEFAULTS.strainSpentSteps, NUMBER_DEFAULTS.strainBadWounds], [2, 1]);
});

test('every default has a schema entry and every schema entry has a default in range', () => {
    assert.deepEqual(Object.keys(NUMBER_SCHEMA).sort(), Object.keys(NUMBER_DEFAULTS).sort());
    for (const [key, spec] of Object.entries(NUMBER_SCHEMA)) {
        assert.equal(spec.type, 'int', key);
        assert.ok(NUMBER_DEFAULTS[key] >= spec.min && NUMBER_DEFAULTS[key] <= spec.max, key);
        assert.ok(spec.label.length > 0, key);
    }
});

test('numbersOf reads the defaults from no settings and from an empty object', () => {
    const fromNothing = numbersOf(null);
    assert.equal(fromNothing.defaultDc, 15);
    assert.deepEqual(fromNothing.words, { easy: 10, fair: 12, hard: 14, 'very hard': 17, 'near impossible': 20 });
    assert.deepEqual(fromNothing.ranks, [2, 3, 4, 5, 6, 7, 8]);
    assert.deepEqual(fromNothing.weights, [100, 100, 80, 60, 40, 20, 0], 'Legend has no practice weight');
    assert.deepEqual(numbersOf({}), fromNothing);
});

test('numbersOf clamps out-of-range ints to the schema and replaces non-integers with the default', () => {
    const read = numbersOf({ defaultDc: 99, dcEasy: 0, weightAdept: 250, rankLegend: -4, gearLegendary: 2.5, strainBadWounds: '3' });
    assert.equal(read.defaultDc, 40);
    assert.equal(read.words.easy, 1);
    assert.equal(read.weights[2], 100);
    assert.equal(read.ranks[6], 0);
    assert.equal(read.gear.legendary, 3, 'a fraction is not an int: the default');
    assert.equal(read.strain.badWounds, 1, 'a string is not an int: the default');
});

test('ranksBefore: a reply from before rankFromTwo reads Novice 0 … Legend 6 unless the reader chose a value (clamped as numbersOf does)', () => {
    assert.deepEqual(Object.values(OLD_RANK_DEFAULTS), [0, 1, 2, 3, 4, 5, 6]);
    assert.deepEqual(ranksBefore(null), [0, 1, 2, 3, 4, 5, 6]);
    assert.deepEqual(ranksBefore({}), [0, 1, 2, 3, 4, 5, 6]);
    assert.deepEqual(ranksBefore({ rankNovice: 2, rankAdept: 9, rankLegend: 40, rankMaster: 'x' }), [2, 1, 9, 3, 4, 5, 10]);
});
