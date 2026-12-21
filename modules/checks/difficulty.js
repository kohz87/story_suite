// The difficulty a check line writes: a difficulty word (easy, fair, hard, very hard, near impossible: their numbers are settings), "normal"
// (the default difficulty under the rule mark skillsPass, else the same as fair), or a whole number from 1 to 40. Under the rule mark rankTasks
// the words are the seven task levels, named for the rank the task takes (novice … legend: their numbers are settings too), and an older word
// reads as the level it stands for (easy novice, fair apprentice, normal adept, hard expert, very hard master, near impossible grandmaster). Pure.

const WHOLE = /^\d+$/u;

/** The task levels, lowest first, as a check line writes them (rule mark rankTasks); numbersOf's `levels` are read by position. */
export const LEVEL_WORDS = Object.freeze(['novice', 'apprentice', 'adept', 'expert', 'master', 'grandmaster', 'legend']);

const OLD_LEVELS = Object.freeze({ easy: 0, fair: 1, normal: 2, hard: 3, 'very hard': 4, 'near impossible': 5 });

const wordOf = value => String(value ?? '').trim().toLowerCase().replace(/^dc\s*/u, '').replace(/\s+/gu, ' ');

/**
 * The task level (0 novice … 6 legend) of a check's difficulty under the rule mark rankTasks: a level word or an older word by its level, a
 * number by the highest level whose number it reaches (below novice's: novice). `levels` is numbersOf's; anything else is null.
 */
export function levelOf(value, levels) {
    if (Number.isSafeInteger(value)) return Math.max(0, levels.reduce((found, number, at) => (value >= number ? at : found), 0));
    const text = wordOf(value);
    if (WHOLE.test(text)) return levelOf(Number(text), levels);
    if (LEVEL_WORDS.includes(text)) return LEVEL_WORDS.indexOf(text);
    return Object.hasOwn(OLD_LEVELS, text) ? OLD_LEVELS[text] : null;
}

/** The difficulty number for `value`, or null when it is none of these. `numbers` is numbersOf(settings); `pass` the rule mark skillsPass; `ranked` rankTasks. */
export function dcOf(value, numbers, pass = false, ranked = false) {
    if (Number.isSafeInteger(value)) return value >= 1 && value <= 40 ? value : null;
    const text = wordOf(value);
    if (WHOLE.test(text)) {
        const number = Number(text);
        return number >= 1 && number <= 40 ? number : null;
    }
    if (ranked) {
        const level = levelOf(text, numbers.levels);
        return level === null ? null : numbers.levels[level];
    }
    if (text === 'normal') return pass ? numbers.defaultDc : numbers.words.fair;
    return Object.hasOwn(numbers.words, text) ? numbers.words[text] : null;
}
