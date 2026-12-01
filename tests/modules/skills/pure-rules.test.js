import test from 'node:test';
import assert from 'node:assert/strict';
import { numbersOf } from '../../../modules/checks/numbers-read.js';
import { RANK_NAMES, RANK_WORDS, clampRank, rankIndexOf } from '../../../modules/skills/ranks.js';
import { RARITIES, gearBonus, rankBonus } from '../../../modules/skills/bonus.js';
import { KINDS, threatFactor, threatOf } from '../../../modules/skills/threat.js';
import { costOf, costSteps } from '../../../modules/skills/strain.js';

const numbers = numbersOf(null);

test('the ladder is seven ranks, each with a word, and a name or position reads back', () => {
    assert.deepEqual(RANK_NAMES, ['Novice', 'Apprentice', 'Adept', 'Expert', 'Master', 'Grandmaster', 'Legend']);
    assert.equal(RANK_WORDS.length, 7);
    assert.equal(rankIndexOf(' grandmaster '), 5);
    assert.equal(rankIndexOf('Champion'), null);
    assert.deepEqual([clampRank(-3), clampRank(9), clampRank(2.5), clampRank(undefined)], [0, 6, 0, 0]);
});

test('rank and gear bonuses come from the check numbers, and no item or an unknown rarity is +0', () => {
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(rank => rankBonus(rank, numbers)), [0, 1, 2, 3, 4, 5, 6]);
    assert.deepEqual(RARITIES.map(rarity => gearBonus(rarity, numbers)), [0, 1, 2, 2, 3]);
    assert.equal(gearBonus(null, numbers), 0);
    assert.equal(gearBonus('mythic', numbers), 0);
});

test('threat by rank: the kind base less the rank offset, kept within 0..5, an unknown kind is common', () => {
    assert.equal(threatOf('vermin', 0), 1);
    assert.equal(threatOf('common', 0), 2);
    assert.equal(threatOf('trained', 2), 2);
    assert.equal(threatOf('elite', 4), 2);
    assert.equal(threatOf('monster', 5), 2);
    assert.equal(threatOf('legend', 6), 3);
    assert.equal(threatOf('legend', 0), 5);
    assert.equal(threatOf('dragon', 0), 2);
    assert.deepEqual(KINDS, ['vermin', 'common', 'trained', 'elite', 'monster', 'legend']);
});

test('the lesson factor by threat index: 0, half, 1, 2, 3, 4; anything else is even', () => {
    assert.deepEqual([0, 1, 2, 3, 4, 5].map(threatFactor), [0, 0.5, 1, 2, 3, 4]);
    assert.equal(threatFactor(9), 1);
});

test('strain cost words read in any case and map to free 0, straining 1, very straining 2', () => {
    assert.equal(costOf('Very  Straining'), 'very straining');
    assert.equal(costOf('heavy'), null);
    assert.deepEqual(['free', 'straining', 'very straining'].map(costSteps), [0, 1, 2]);
    assert.equal(costSteps(null), 0);
});
