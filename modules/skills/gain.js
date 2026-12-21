// What one use teaches, in practice points before the rank's weight (progress.js applies the weight):
// a check by its band and difficulty (a failure, a trivial success, a success above the default difficulty: a hard one, any other success; trivial
// is below the easy word's number, or under the rule mark rankTasks a pass without a roll; the numbers decide the points and what counts as trivial or hard), a lesson by the threat of the foe kind (5 times the lesson factor), and a
// training line by its sessions (one point a session, at most the days the clock moved, at least one, at most 60, or less when it shares the skip's 60). Pure.

import { threatFactor } from './threat.js';

/** The most sessions one training line may count. */
export const MAX_SESSIONS = 60;

const LESSON_BASE = 5;

/**
 * The points of one check: `band` is great, success, at a cost or failure; `dc` the difficulty; `numbers` is numbersOf(settings); `pass` the rule mark
 * skillsPass, under which a great success always pays a hard success; `ranked` the rule mark rankTasks, under which only a pass without a roll
 * (`unrolled`) is trivial and a success above the adept task level (numbers.defaultDc then) is a hard one.
 */
export function practiceGain({ band, dc, unrolled = false }, numbers, pass = false, ranked = false) {
    if (ranked && unrolled === true) return numbers.practice.trivial;
    if (band === 'failure') return numbers.practice.failure;
    if (pass && band === 'great') return numbers.practice.hardSuccess;
    if (!ranked && dc < numbers.words.easy) return numbers.practice.trivial;
    if ((band === 'great' || band === 'success') && dc > numbers.defaultDc) return numbers.practice.hardSuccess;
    return numbers.practice.success;
}

/** The points of one lesson from a foe kind's threat (a threat with no factor teaches nothing: 0). */
export function lessonPoints(threat) {
    return Math.round(LESSON_BASE * threatFactor(threat));
}

/** The points of a training line: its sessions, at most the days the clock moved (at least one), and at most MAX_SESSIONS. `share` (rule mark sharedTraining) is how many different skills
 * of the same person the reply trains: one skip pays MAX_SESSIONS points in all, so a line pays at most floor(MAX_SESSIONS / share), and at least 1. */
export function trainPoints(sessions, days, share = 1) {
    const cap = Number.isSafeInteger(share) && share > 1 ? Math.max(1, Math.floor(MAX_SESSIONS / share)) : MAX_SESSIONS;
    return Math.min(cap, Math.max(1, Math.min(sessions, Math.max(1, days))));
}
