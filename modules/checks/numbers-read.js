// Reads the check numbers from the settings tree: each int clamped to its schema range, a missing or wrong one taking its default.
// Pure. The shape is what the rules read (difficulty words, rank and gear bonus, practice, weight by rank, Strain), not the flat keys.

import { BEFORE_PASS_DEFAULTS, NUMBER_DEFAULTS, NUMBER_SCHEMA, OLD_RANK_DEFAULTS } from './numbers.js';

/** The rank ladder, lowest first; the rank bonus and the practice weight are read by position. */
export const RANK_NAMES = Object.freeze(['Novice', 'Apprentice', 'Adept', 'Expert', 'Master', 'Grandmaster', 'Legend']);

const RANK_KEYS = Object.freeze(['rankNovice', 'rankApprentice', 'rankAdept', 'rankExpert', 'rankMaster', 'rankGrandmaster', 'rankLegend']);
const LEVEL_KEYS = Object.freeze(['levelNovice', 'levelApprentice', 'levelAdept', 'levelExpert', 'levelMaster', 'levelGrandmaster', 'levelLegend']);
const WEIGHT_KEYS = Object.freeze(['weightNovice', 'weightApprentice', 'weightAdept', 'weightExpert', 'weightMaster', 'weightGrandmaster']);

function intOf(source, key, defaults = NUMBER_DEFAULTS) {
    const { min, max } = NUMBER_SCHEMA[key];
    const value = source[key];
    return Number.isSafeInteger(value) ? Math.min(max, Math.max(min, value)) : defaults[key];
}

/**
 * The check numbers from the settings (`settings` may be null or any object). → {
 *   defaultDc, words: { easy, fair, hard, 'very hard', 'near impossible' }, levels: [7 task levels, novice first], ranks: [7 bonuses, Novice first],
 *   gear: { common, uncommon, rare, epic, legendary }, practice: { trivial, failure, success, hardSuccess, use: [gain 1, gain 2, gain 3] },
 *   training: { month, most } (what a time skip pays: points a month, and at most),
 *   weights: [7 percentages, Novice first; Legend is 0: no practice counts toward it], strain: { spentSteps, badWounds }, woundHealDays }.
 */
export function numbersOf(settings, defaults = NUMBER_DEFAULTS) {
    const source = settings && typeof settings === 'object' ? settings : {};
    const read = key => intOf(source, key, defaults);
    return {
        defaultDc: read('defaultDc'),
        words: { easy: read('dcEasy'), fair: read('dcFair'), hard: read('dcHard'), 'very hard': read('dcVeryHard'), 'near impossible': read('dcNearImpossible') },
        levels: LEVEL_KEYS.map(read),
        ranks: RANK_KEYS.map(read),
        gear: { common: read('gearCommon'), uncommon: read('gearUncommon'), rare: read('gearRare'), epic: read('gearEpic'), legendary: read('gearLegendary') },
        practice: { trivial: read('practiceTrivial'), failure: read('practiceFailure'), success: read('practiceSuccess'), hardSuccess: read('practiceHardSuccess'), use: [read('practiceUse'), read('practiceLesson'), read('practiceBreakthrough')] },
        training: { month: read('trainMonth'), most: read('trainSkipMost') },
        weights: [...WEIGHT_KEYS.map(read), 0],
        strain: { spentSteps: read('strainSpentSteps'), badWounds: read('strainBadWounds') },
        woundHealDays: read('woundHealDays'),
    };
}

/**
 * The rank bonuses (7, Novice first) of a check on a reply without the rule mark rankFromTwo: a value the reader chose wins, else the old
 * default (Novice 0 … Legend 6). `chosen` is only what the reader set (ctx.chosenSettings), or any object; null or not an object is none.
 */
export function ranksBefore(chosen) {
    const source = chosen && typeof chosen === 'object' ? chosen : {};
    return RANK_KEYS.map(key => intOf(source, key, OLD_RANK_DEFAULTS));
}

/**
 * The numbers a reply reads: with the rule mark skillsPass (`pass`), numbersOf(settings); without it, a value the reader chose wins, else the
 * default from before the mark. `chosen` is only what the reader set (ctx.chosenSettings); null when the host cannot tell, then `settings`.
 * With the rule mark rankTasks (`ranked`) the default difficulty is the adept task level (the words stay: Strain reads them).
 */
export function numbersFor(settings, chosen, pass, ranked = false) {
    const numbers = pass ? numbersOf(settings) : numbersOf(chosen ?? settings, { ...NUMBER_DEFAULTS, ...BEFORE_PASS_DEFAULTS });
    return ranked ? { ...numbers, defaultDc: numbers.levels[2] } : numbers;
}
