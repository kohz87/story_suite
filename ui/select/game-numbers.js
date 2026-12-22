// Check numbers: the numbers a check is rolled with. The checks module's settings (flat int keys such as `levelAdept`) are drawn in the mock's groups, each edited in place;
// without them the page shows the task levels the built-in checks use and the social cap, the numbers this build has. (The difficulty words and the
// default difficulty only older replies read are not shown: the task levels took their place. The hard and very hard words' numbers are, as where
// Strain starts: it counts its steps from them.)
import { gameRows } from './game-rows.js';

// Small counts in words, as the mock writes them.
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const harder = n => `${WORDS[n] ?? n} step${n === 1 ? '' : 's'} harder`;
const wounds = n => (n === 1 ? 'a wound step' : `${WORDS[n] ?? n} wound steps`);
const signed = n => `${n < 0 ? '' : '+'}${n}`;
// The checks module's own defaults, for Reset all to default.
const DEFAULTS = {
  dcHard: 16, dcVeryHard: 18, levelNovice: 5, levelApprentice: 8, levelAdept: 11, levelExpert: 14, levelMaster: 17, levelGrandmaster: 20, levelLegend: 23, rankNovice: 2, rankApprentice: 4, rankAdept: 6, rankExpert: 8, rankMaster: 10, rankGrandmaster: 12, rankLegend: 14,
  gearCommon: 0, gearUncommon: 1, gearRare: 2, gearEpic: 2, gearLegendary: 3, practiceTrivial: 1, practiceFailure: 5, practiceSuccess: 10, practiceHardSuccess: 20, trainMonth: 10, trainSkipMost: 360,
  weightNovice: 100, weightApprentice: 100, weightAdept: 90, weightExpert: 75, weightMaster: 60, weightGrandmaster: 40, strainSpentSteps: 2, strainBadWounds: 1,
};
const HINTS = { practiceHardSuccess: 'a success above the adept task level', levelAdept: 'also the difficulty when none is written', trainMonth: 'shared between the skills a person trained; under a week pays 1 point in all, and training alone stops at Expert; “Longest time jump” (30 days unless changed) limits how much time one reply can pass', trainSkipMost: 'practice points for each person, however long the skip' };
const GROUPS = [
  { id: 'levels', label: 'Task levels', keys: [['levelNovice', 'novice'], ['levelApprentice', 'apprentice'], ['levelAdept', 'adept'], ['levelExpert', 'expert'], ['levelMaster', 'master'], ['levelGrandmaster', 'grandmaster'], ['levelLegend', 'legend']], say: (word, n) => `${word} ${n}` },
  { id: 'ranks', label: 'Rank bonus (with skills on)', keys: [['rankNovice', 'Novice'], ['rankApprentice', 'Apprentice'], ['rankAdept', 'Adept'], ['rankExpert', 'Expert'], ['rankMaster', 'Master'], ['rankGrandmaster', 'Grandmaster'], ['rankLegend', 'Legend']], say: (word, n) => `${word} ${signed(n)}` },
  { id: 'gear', label: 'Gear bonus by rarity', keys: [['gearCommon', 'common'], ['gearUncommon', 'uncommon'], ['gearRare', 'rare'], ['gearEpic', 'epic'], ['gearLegendary', 'legendary']], say: (word, n) => `${word} ${signed(n)}` },
  { id: 'practice', label: 'Practice per result', keys: [['practiceTrivial', 'trivial'], ['practiceFailure', 'failure'], ['practiceSuccess', 'success'], ['practiceHardSuccess', 'hard success']], say: (word, n) => `${word} ${n}` },
  { id: 'training', label: 'Practice from a time skip', keys: [['trainMonth', 'points a month'], ['trainSkipMost', 'most one skip can pay']], say: (word, n) => (word === 'points a month' ? `${n} a month` : `at most ${n} a skip`) },
  { id: 'weight', label: 'Practice weight by rank', keys: [['weightNovice', 'Novice'], ['weightApprentice', 'Apprentice'], ['weightAdept', 'Adept'], ['weightExpert', 'Expert'], ['weightMaster', 'Master'], ['weightGrandmaster', 'Grandmaster']], say: (_word, n) => String(n), tail: '%' },
  { id: 'strainFrom', label: 'Strain from difficulty', keys: [['dcHard', 'one step'], ['dcVeryHard', 'two steps']], say: (word, n) => `${word} from ${n}` },
  { id: 'strain', label: 'Strain and wounds', keys: [['strainSpentSteps', 'steps harder when Spent'], ['strainBadWounds', 'wound steps on a bad result']], say: (word, n) => (word === 'steps harder when Spent' ? `Spent: ${harder(n)}` : `a bad result costs ${wounds(n)}`) },
];
// The task levels the built-in checks read (the checks module's defaults).
const BUILT_IN_LEVELS = 'novice 5 · apprentice 8 · adept 11 · expert 14 · master 17 · grandmaster 20 · legend 23';

/** `values` = the checks settings, or null. Returns { fromSettings, groups: [{ id, label, summary, rows }] }; a group with no rows cannot be edited. */
export function checkNumbers(values, answers) {
  const have = values && typeof values === 'object' && Number.isFinite(values.dcEasy);
  if (!have) {
    const cap = gameRows(answers, [['director.socialCap', { label: 'Social checks: most a check moves' }]]);
    return {
      fromSettings: false,
      groups: [
        { id: 'levels', label: 'Task levels', summary: BUILT_IN_LEVELS, rows: [] },
        ...(cap.length ? [{ id: 'socialCap', label: 'Social checks: most a check moves', summary: `${cap[0].value ?? cap[0].default}`, rows: cap }] : []),
      ],
    };
  }
  const groups = GROUPS.flatMap(group => {
    const keys = group.keys.filter(([key]) => Number.isFinite(values[key]));
    if (!keys.length) return [];
    return [{
      id: group.id, label: group.label,
      summary: `${keys.map(([key, word]) => group.say(word, values[key])).join(' · ')}${group.tail ?? ''}`,
      rows: keys.map(([key, word]) => ({ key: `game.checks.${key}`, type: 'num', label: word, value: values[key], default: DEFAULTS[key] ?? null, ...(HINTS[key] ? { hint: HINTS[key] } : {}) })),
    }];
  });
  return { fromSettings: true, groups };
}
