// What one `~ train` line pays under the rule mark trainMonths: its skill's share of the person's pool for this skip (./train-pool.js), split over the
// reply's train lines that name a skill they have. The line's receipt keeps the decision (`decided`: whose, which skill, the days, the clock's end, the
// points and the two settings), so:
//   a Continue (or the safety net's lines) is paid only from what the earlier part of the reply left of the pool, by that part's settings;
//   a Re-read of a reply whose train lines and clock are as they were pays each line what it paid, also after a Continue or a deleted earlier reply;
//   an edited one (a train line added, changed or gone, or the time line) is split anew, by the settings the reply was made with.

import { checkNumbers } from './numbers.js';
import { daysMoved } from './condition-days.js';
import { claimReader, sessionsOf } from './train-share.js';
import { skipPays } from './train-pool.js';

const decisions = receipts => receipts.map(receipt => receipt?.decided).filter(kept => Number.isSafeInteger(kept?.points) && typeof kept.skill === 'string');

/** → the points (before the rank's weight) of `line`, kept on its receipt, or undefined when the reply is not under the mark. */
export function trainPay(ctx, line) {
    const { rules, lines, held, decided } = ctx.carrier ?? {};
    if (rules?.includes('trainMonths') !== true || typeof lines !== 'function' || !held || !decided) return undefined;
    const claimOf = claimReader(ctx);
    const own = claimOf(line);
    if (!own) return 0; // (it trains nobody's skill: the command refuses it)
    const before = decisions(held.before());
    const stood = decisions(held.stood());
    const mine = kept => (kept.who ?? 'you') === own.owner;
    const paid = before.filter(mine);
    // (each skill once, by its first line; one an earlier part of the reply trained is refused, so it takes no share)
    const rows = new Map();
    for (const each of lines()) {
        const claim = claimOf(each);
        if (claim?.owner === own.owner && !rows.has(claim.skill) && !paid.some(kept => kept.skill === claim.skill)) rows.set(claim.skill, each);
    }
    if (!rows.has(own.skill)) return 0;
    const days = daysMoved(ctx);
    const to = ctx.time();
    const { month, most } = before[0] ?? stood[0] ?? checkNumbers(ctx).training;
    const were = [...rows.values()].map(each => held.of(each.raw)?.decided);
    const same = were.every(kept => Number.isSafeInteger(kept?.points)) && were.length === stood.filter(mine).length
        && were.some(kept => kept.days === days || (kept.to !== null && kept.to === to));
    const at = [...rows.keys()].indexOf(own.skill);
    const points = same ? were[at].points
        : skipPays(days, [...rows.values()].map(sessionsOf), { month, most }, paid.reduce((sum, kept) => sum + kept.points, 0))[at];
    // (kept as it was decided: a Continue's first part has its own days and end)
    const kept = same ? were[at] : { days, to };
    decided.keep({ ...(own.owner === 'you' ? {} : { who: own.owner }), skill: own.skill, days: kept.days, to: kept.to, points, month, most });
    return points;
}
