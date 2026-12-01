// What one use teaches, in practice points before the rank's weight (progress.js applies the weight):
// a check by its band and difficulty (a failure 3, a trivial one 1, a success above the default difficulty 10, any other success 5; trivial is
// below the easy word's number; the numbers decide the points and what counts as trivial or hard), a lesson by the threat of the foe kind (5 times the lesson factor), and a
// training line by its sessions (one point a session, at most the days the clock moved, at least one, at most 60). Pure.

import { threatFactor } from './threat.js';

/** The most sessions one training line may count. */
export const MAX_SESSIONS = 60;

const LESSON_BASE = 5;

/** The points of one check: `band` is great, success, at a cost or failure; `dc` the difficulty; `numbers` is numbersOf(settings). */
export function practiceGain({ band, dc }, numbers) {
    if (band === 'failure') return numbers.practice.failure;
    if (dc < numbers.words.easy) return numbers.practice.trivial;
    if ((band === 'great' || band === 'success') && dc > numbers.defaultDc) return numbers.practice.hardSuccess;
    return numbers.practice.success;
}

/** The points of one lesson from a foe kind's threat (a threat with no factor teaches nothing: 0). */
export function lessonPoints(threat) {
    return Math.round(LESSON_BASE * threatFactor(threat));
}

/** The points of a training line: its sessions, at most the days the clock moved (at least one), and at most MAX_SESSIONS. */
export function trainPoints(sessions, days) {
    return Math.min(MAX_SESSIONS, Math.max(1, Math.min(sessions, Math.max(1, days))));
}
