// Practice toward the next rank. A skill's progress is 0 to 99 and shows as x / 100. Points are weighted by the rank the skill is at
// (the numbers' practice weights: Novice 100%, Apprentice 100%, Adept 80%, Expert 60%, Master 40%, Grandmaster 20%, Legend 0: nothing more
// to learn). A weighted gain rounds to whole points and is at least 1 while the weight is above 0. Progress past 100 carries into the next
// rank, and several ranks can be passed by one gain; at Legend the progress stays 0. Pure.

import { RANK_NAMES, clampRank } from './ranks.js';

/** The progress a rank takes to reach the next one. */
export const NEXT = 100;

/** A progress value kept within 0..99 (anything that is not a whole number is 0). */
export function progressOf(value) {
    return Number.isSafeInteger(value) ? Math.min(NEXT - 1, Math.max(0, value)) : 0;
}

/** The weight (a percentage) of the rank at `rank`, from the numbers. */
export function weightOf(rank, numbers) {
    return numbers.weights[clampRank(rank)] ?? 0;
}

/**
 * One gain of `points` on a skill row ({ rank, progress }) → { rank, progress, gained, rankUp }: `rankUp` is the new rank's name when the
 * gain passed at least one rank, else null. `gained` is the weighted points added (0 when the weight is 0 or the points are not above 0).
 * `stop`: a rank this gain may fill (progress 99) but not leave; `stopped: true` when that cut it, `asked` the points it had without the cut. A row already there or above gains nothing.
 */
export function progressStep(row, points, numbers, stop = null) {
    const start = clampRank(row.rank);
    const weight = weightOf(start, numbers);
    const full = points > 0 && weight > 0 ? Math.max(1, Math.round(points * weight / 100)) : 0;
    const room = stop === null ? Infinity : Math.max(0, stop * NEXT + NEXT - 1 - start * NEXT - progressOf(row.progress));
    const gained = Math.min(full, room);
    const stopped = stop !== null && points > 0 && (full > room || room === 0);
    let rank = start;
    let progress = progressOf(row.progress) + gained;
    while (progress >= NEXT && rank < RANK_NAMES.length - 1) {
        progress -= NEXT;
        rank += 1;
    }
    if (rank === RANK_NAMES.length - 1) progress = 0;
    return { rank, progress, gained, rankUp: rank > start ? RANK_NAMES[rank] : null, ...(stop === null ? {} : { asked: full }), ...(stopped ? { stopped } : {}) };
}
