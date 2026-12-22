// Every number a check uses, as settings (Pulse and checks › Check numbers): the default difficulty, the difficulty words, the task levels
// (rule mark rankTasks: a difficulty named by the rank the task takes; the default difficulty and the words are an older reply's), the rank bonus,
// the gear bonus by rarity, the practice per result, what training over a time skip pays, the practice weight by rank, the Strain effects and how fast wounds heal. Flat keys, so each is one int setting.
// NPC State's social strength and most a check moves are NOT here (they are NPC State's settings; the social part arrives already scaled and capped).
// Pure: the defaults and the schema only; reading them is numbers-read.js.

/** The default of every check number, by its setting key. */
export const NUMBER_DEFAULTS = Object.freeze({
    defaultDc: 14,
    dcEasy: 10,
    dcFair: 12,
    dcHard: 16,
    dcVeryHard: 18,
    dcNearImpossible: 20,
    levelNovice: 5,
    levelApprentice: 8,
    levelAdept: 11,
    levelExpert: 14,
    levelMaster: 17,
    levelGrandmaster: 20,
    levelLegend: 23,
    rankNovice: 2,
    rankApprentice: 4,
    rankAdept: 6,
    rankExpert: 8,
    rankMaster: 10,
    rankGrandmaster: 12,
    rankLegend: 14,
    gearCommon: 0,
    gearUncommon: 1,
    gearRare: 2,
    gearEpic: 2,
    gearLegendary: 3,
    practiceTrivial: 1,
    practiceFailure: 5,
    practiceSuccess: 10,
    practiceHardSuccess: 20,
    practiceUse: 10,
    practiceLesson: 20,
    practiceBreakthrough: 30,
    trainMonth: 10,
    trainSkipMost: 360,
    weightNovice: 100,
    weightApprentice: 100,
    weightAdept: 90,
    weightExpert: 75,
    weightMaster: 60,
    weightGrandmaster: 40,
    strainSpentSteps: 2,
    strainBadWounds: 1,
    woundHealDays: 3,
});

/** The defaults that changed with the rule mark skillsPass, as they were before it: an older reply reads these where the reader chose none. */
export const BEFORE_PASS_DEFAULTS = Object.freeze({
    defaultDc: 15, dcHard: 14, dcVeryHard: 17,
    rankApprentice: 3, rankAdept: 4, rankExpert: 5, rankMaster: 6, rankGrandmaster: 7, rankLegend: 8,
    practiceFailure: 3, practiceSuccess: 5, practiceHardSuccess: 10, practiceUse: 5, practiceLesson: 10, practiceBreakthrough: 20,
    weightAdept: 80, weightExpert: 60, weightMaster: 40, weightGrandmaster: 20,
});

/** The rank bonus defaults before the rule mark rankFromTwo (Novice 0 … Legend 6): an older reply's check reads these where the reader chose none. */
export const OLD_RANK_DEFAULTS = Object.freeze({ rankNovice: 0, rankApprentice: 1, rankAdept: 2, rankExpert: 3, rankMaster: 4, rankGrandmaster: 5, rankLegend: 6 });

/**
 * The settings schema: key → { type, label, hint?, older?, min, max }. Labels are what the Settings screen shows, in plain words. `older`: a number only
 * a reply made before the rule mark rankTasks reads (the task levels took its place), kept so such a reply reads it as before; Settings no longer shows it.
 * The hard and very hard words' numbers are not older: Strain counts its steps from them, for every reply (skills/condition-try.js).
 */
export const NUMBER_SCHEMA = Object.freeze({
    defaultDc: { type: 'int', label: 'Difficulty when none is written', older: true, min: 1, max: 40 },
    dcEasy: { type: 'int', label: 'Difficulty word: easy', older: true, min: 1, max: 40 },
    dcFair: { type: 'int', label: 'Difficulty word: fair', older: true, min: 1, max: 40 },
    dcHard: { type: 'int', label: 'Strain: one step from difficulty', hint: 'also the word hard of an older reply', min: 1, max: 40 },
    dcVeryHard: { type: 'int', label: 'Strain: two steps from difficulty', hint: 'also the words very hard of an older reply', min: 1, max: 40 },
    dcNearImpossible: { type: 'int', label: 'Difficulty word: near impossible', older: true, min: 1, max: 40 },
    levelNovice: { type: 'int', label: 'Task level: novice', min: 1, max: 40 },
    levelApprentice: { type: 'int', label: 'Task level: apprentice', min: 1, max: 40 },
    levelAdept: { type: 'int', label: 'Task level: adept', hint: 'also the difficulty when none is written', min: 1, max: 40 },
    levelExpert: { type: 'int', label: 'Task level: expert', min: 1, max: 40 },
    levelMaster: { type: 'int', label: 'Task level: master', min: 1, max: 40 },
    levelGrandmaster: { type: 'int', label: 'Task level: grandmaster', min: 1, max: 40 },
    levelLegend: { type: 'int', label: 'Task level: legend', min: 1, max: 40 },
    rankNovice: { type: 'int', label: 'Rank bonus: Novice', min: 0, max: 15 },
    rankApprentice: { type: 'int', label: 'Rank bonus: Apprentice', min: 0, max: 15 },
    rankAdept: { type: 'int', label: 'Rank bonus: Adept', min: 0, max: 15 },
    rankExpert: { type: 'int', label: 'Rank bonus: Expert', min: 0, max: 15 },
    rankMaster: { type: 'int', label: 'Rank bonus: Master', min: 0, max: 15 },
    rankGrandmaster: { type: 'int', label: 'Rank bonus: Grandmaster', min: 0, max: 15 },
    rankLegend: { type: 'int', label: 'Rank bonus: Legend', min: 0, max: 15 },
    gearCommon: { type: 'int', label: 'Gear bonus: common', min: 0, max: 10 },
    gearUncommon: { type: 'int', label: 'Gear bonus: uncommon', min: 0, max: 10 },
    gearRare: { type: 'int', label: 'Gear bonus: rare', min: 0, max: 10 },
    gearEpic: { type: 'int', label: 'Gear bonus: epic', min: 0, max: 10 },
    gearLegendary: { type: 'int', label: 'Gear bonus: legendary', min: 0, max: 10 },
    practiceTrivial: { type: 'int', label: 'Practice for a trivial success', min: 0, max: 100 },
    practiceFailure: { type: 'int', label: 'Practice for a failure', min: 0, max: 100 },
    practiceSuccess: { type: 'int', label: 'Practice for a success', min: 0, max: 100 },
    practiceHardSuccess: { type: 'int', label: 'Practice for a hard success', hint: 'a success above the adept task level', min: 0, max: 100 },
    practiceUse: { type: 'int', label: 'Practice from use: meaningful use', hint: 'a practice line with gain 1, no roll needed', min: 0, max: 100 },
    practiceLesson: { type: 'int', label: 'Practice from use: a real lesson', hint: 'gain 2', min: 0, max: 100 },
    practiceBreakthrough: { type: 'int', label: 'Practice from use: a breakthrough', hint: 'gain 3', min: 0, max: 100 },
    trainMonth: { type: 'int', label: 'Practice from a time skip, points a month', hint: 'shared between the skills a person trained, by how much they trained each; under a week pays 1 point in all, and training alone stops at Expert; “Longest time jump” (30 days unless changed) limits how much time one reply can pass', min: 1, max: 100 },
    trainSkipMost: { type: 'int', label: 'Most one time skip can pay', hint: 'practice points for each person, however long the skip', min: 1, max: 2000 },
    weightNovice: { type: 'int', label: 'Practice weight: Novice (%)', min: 0, max: 100 },
    weightApprentice: { type: 'int', label: 'Practice weight: Apprentice (%)', min: 0, max: 100 },
    weightAdept: { type: 'int', label: 'Practice weight: Adept (%)', min: 0, max: 100 },
    weightExpert: { type: 'int', label: 'Practice weight: Expert (%)', min: 0, max: 100 },
    weightMaster: { type: 'int', label: 'Practice weight: Master (%)', min: 0, max: 100 },
    weightGrandmaster: { type: 'int', label: 'Practice weight: Grandmaster (%)', min: 0, max: 100 },
    strainSpentSteps: { type: 'int', label: 'Strain spent: steps harder', min: 0, max: 5 },
    strainBadWounds: { type: 'int', label: 'Strain: wound steps for a bad result', min: 0, max: 5 },
    woundHealDays: { type: 'int', label: 'Wounds: story days to heal one step', min: 1, max: 60 },
});
