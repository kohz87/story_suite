// What one time skip pays one person who trained over it (rule mark trainMonths): a pool by the time passed, so many points a month of thirty days, pro rata
// to the nearest whole point, at most the most one skip can pay (the check numbers' `training`), split between their skills by the sessions each was given.
// Whole points, the largest remainders first and a tie to the earlier line. A skip of a week or more pays each skill at least 1 (the one way past the pool);
// a shorter one pays 1 in all, to the skill trained most. No skill is paid more points than its sessions; what that cuts goes to nobody. Pure.

/** The rank training alone can fill but never leave: Expert (points from `~ train` rest at its 99). */
export const TRAIN_STOP = 3;

const MONTH = 30;
const WEEK = 7;
const MOST_SESSIONS = 1e6; // (a longer count weighs as this, so the split stays in whole numbers)

/** Whether a skip of `days` is too short for the pool: it pays one point in all. */
export const shortSkip = days => days < WEEK;

// `pool` whole points over `weights` (whole numbers from 1), each at least 1.
function split(pool, weights) {
    const out = weights.map(() => 1);
    let open = weights.map((_weight, at) => at);
    let left = pool;
    // (a share under one point is lifted to 1 and leaves the split, which may bring another under it)
    for (;;) {
        const all = open.reduce((sum, at) => sum + weights[at], 0);
        const small = open.filter(at => left * weights[at] < all);
        if (!small.length) {
            const rows = open.map(at => ({ at, rest: (left * weights[at]) % all }));
            for (const { at } of rows) out[at] = Math.floor((left * weights[at]) / all);
            const over = left - open.reduce((sum, at) => sum + out[at], 0);
            for (const { at } of rows.sort((a, b) => b.rest - a.rest || a.at - b.at).slice(0, Math.max(0, over))) out[at] += 1;
            return out;
        }
        open = open.filter(at => !small.includes(at));
        left -= small.length;
        if (!open.length) return out;
    }
}

/**
 * The points of each skill of one person, in the order of `sessions` (one number a skill, in line order). `training` is { month, most }; `paid` what the same
 * skip already paid them (an earlier part of the reply), which the pool is less by.
 */
export function skipPays(days, sessions, training, paid = 0) {
    const weights = sessions.map(count => Math.min(count, MOST_SESSIONS));
    if (shortSkip(days)) {
        const most = weights.indexOf(Math.max(...weights));
        return weights.map((_weight, at) => (at === most && paid === 0 ? 1 : 0));
    }
    const pool = Math.min(training.most, Math.round((days * training.month) / MONTH));
    return split(Math.max(0, pool - paid), weights).map((share, at) => Math.min(share, weights[at]));
}
