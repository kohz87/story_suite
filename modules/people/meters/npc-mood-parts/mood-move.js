// Moving a mood's axes by a story line (rule mark `moodMoves`; owner, 28 Dec: a new mood word reset all three): each named axis takes a step by the size of
// the moment, on top of what is left of the mood, and fades from there.
import { clampAxis, dayOf } from './axes.js';
import { cleanReason } from './text.js';
import { decayMood } from './settle.js';

const STEP = Object.freeze({ ordinary: 1, meaningful: 2, major: 3, extreme: 4 });
const AXES = ['v', 'a', 'd'];

/**
 * The mood moved at story minute `minutes`. `said`: the axes the line named, each 1 (up) or -1 (down); or `toward`: the numbers of a mood word, which each axis
 * goes toward by at most the step. `tier`: the size of the moment. → the new mood (the axes not named stay as they have faded to).
 */
export function moveMood(mood, minutes, { said = null, toward = null, tier = 'ordinary', reason = '' }) {
    const settled = decayMood(mood, minutes);
    const step = STEP[tier] ?? STEP.ordinary;
    const next = Object.fromEntries(AXES.map(axis => [axis, clampAxis(settled[axis] + (said ? (Math.sign(said[axis] ?? 0) * step)
        : Math.max(-step, Math.min(step, (toward?.[axis] ?? settled[axis]) - settled[axis]))))]));
    return { ...settled, ...next, cause: cleanReason(reason), at: dayOf(minutes), from: { ...next } };
}
