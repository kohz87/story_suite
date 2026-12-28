// The words the story model gets for the four built-in meters in place of their numbers (owner, 28 Dec: a bare "trust 10" was played as deep trust). The bands
// turn past each milestone gate (25, 50, 75), so someone held at a gate keeps the word below it.

const steps = (word, top) => [`a little ${word}`, word, `deep ${word}`, top ?? `unwavering ${word}`];
const WORDS = Object.freeze({
    trust: { up: steps('trust'), down: steps('distrust') },
    affection: { up: steps('affection'), down: steps('dislike', 'hatred') },
    desire: { up: steps('desire'), down: steps('aversion') },
    tension: { up: steps('tension', 'unbearable tension'), down: steps('ease', 'complete ease') },
});

/** The words for `value` of a built-in meter: '' while neutral (under 10 either way), null for a meter that is not built in. */
export function feelingWord(meter, value) {
    const words = Object.hasOwn(WORDS, meter) ? WORDS[meter] : null;
    if (!words) return null;
    const size = Math.abs(Number(value) || 0);
    if (size < 10) return '';
    return words[value > 0 ? 'up' : 'down'][size <= 25 ? 0 : size <= 50 ? 1 : size <= 75 ? 2 : 3];
}

/** One person's part of the line: "Kel: trust, a little affection"; "Kel: neutral" with nothing to name. */
export const feelingPart = (name, words) => `${name}: ${words.filter(Boolean).join(', ') || 'neutral'}`;

/** The line for `people` (feelingPart texts); `more`: a line with the heading and the rule stands above it already. */
export const feelingLine = (people, more = false) => (more ? `Also: ${people.join('; ')}.`
    : `How they feel about {{user}} now: ${people.join('; ')}. Anything not named is neutral. Play them no closer than this, even if another note sounds warmer.`);
