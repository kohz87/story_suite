// Practice a skill got by itself after a reply's lines (named in the prose, or the kill was made with it: named-practice.js), and what happens when a
// Continue of the same reply then writes a practice line or a check for that skill: the practice it got by itself is taken back, once, and the line's or
// the check's own is paid, as a Re-read of the whole reply (which reads all its lines first) pays it.

import { NEXT, progressStep } from './progress.js';
import { standingOf } from './row.js';
import { checkNumbers } from './numbers.js';

const autoKey = (sid, skill) => `skills:auto:${sid}:${skill}`;

/** Notes that `skill` grew by itself in the reply `sid`. */
export function noteAuto(ctx, sid, skill) {
    ctx.claim(autoKey(sid, skill));
}

/**
 * `row` without the practice it got by itself in this reply, or null when it got none (or it was taken back already). Asked only for a skill that has
 * grown in the reply; the caller refuses (which keeps no claim) or pays its own practice from the row given back.
 */
export function takeBackAuto(ctx, sid, row) {
    if (ctx.claim(autoKey(sid, row.id)) || !ctx.claim(`${autoKey(sid, row.id)}:back`)) return null;
    const numbers = checkNumbers(ctx, true);
    const { rank, progress } = standingOf(row);
    const { gained } = progressStep({ rank, progress }, numbers.practice.use?.[0] ?? 0, numbers);
    return { ...row, points: Math.max(0, rank * NEXT + progress - gained) };
}
