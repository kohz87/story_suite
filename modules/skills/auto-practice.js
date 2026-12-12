// Practice a skill got by itself after a reply's lines (named in the prose, or the kill was made with it: named-practice.js), and what happens when a
// Continue of the same reply then writes a practice line or a check for that skill: the practice it got by itself is taken back, once, and the line's or
// the check's own is paid, as a Re-read of the whole reply (which reads all its lines first) pays it.

import { NEXT, progressStep } from './progress.js';
import { standingOf } from './row.js';
import { RANK_NAMES } from './ranks.js';
import { checkNumbers } from './numbers.js';

const autoKey = (sid, skill) => `skills:auto:${sid}:${skill}`;

/** Notes that `skill` grew by itself in the reply `sid` (`up`: it passed a rank, so its gain was weighed at the rank below). */
export function noteAuto(ctx, sid, skill, up) {
    ctx.claim(autoKey(sid, skill));
    if (up) ctx.claim(`${autoKey(sid, skill)}:up`);
}

/**
 * `row` without the practice it got by itself in this reply, or null when it got none (or it was taken back already).
 */
export function takeBackAuto(ctx, sid, row) {
    if (!ctx.claimed(autoKey(sid, row.id)) || !ctx.claim(`${autoKey(sid, row.id)}:back`)) return null;
    const numbers = checkNumbers(ctx, true);
    const { rank, progress } = standingOf(row);
    // (the top rank: nothing more to learn, and nothing to take back)
    if (rank === RANK_NAMES.length - 1) return row;
    const { gained } = progressStep({ rank: ctx.claimed(`${autoKey(sid, row.id)}:up`) ? rank - 1 : rank, progress: 0 }, numbers.practice.use?.[0] ?? 0, numbers);
    return { ...row, points: Math.max(0, rank * NEXT + progress - gained) };
}
