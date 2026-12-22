// What one `~ train` line pays under the rule mark trainMonths: its skill's share of the person's pool for this skip (./train-pool.js), split over the
// reply's train lines that name a skill they have. The line's receipt keeps the decision (`decided`: whose, which skill, the
// points and the two settings), so:
//   a Continue (or the safety net's lines) is paid only from what the earlier part of the reply left of the pool, by that part's settings;
//   a Re-read of a reply whose train lines and time lines are as they were pays each line what it paid, also after a Continue or a deleted earlier reply;
//   an edited one (a train line added, changed or gone, or the time line) is split anew, by the settings the reply was made with.

import { checkNumbers } from './numbers.js';
import { daysMoved } from './condition-days.js';
import { claimReader, sessionsOf } from './train-share.js';
import { shortSkip, skipPays } from './train-pool.js';

const decisions = receipts => receipts.map(receipt => receipt?.decided).filter(kept => Number.isSafeInteger(kept?.points) && typeof kept.skill === 'string');

// Whether the reply's time lines are, in order, the ones its receipts say it was read with.
function sameClock(lines, held) {
    const read = held.stood().filter(receipt => receipt?.type === 'capture.time');
    const now = lines.filter(line => line?.kind === 'time');
    return now.length === read.length && now.every((line, at) => held.of(line.raw)?.line === read[at].line);
}

/** → { points, given? }: the points (before the rank's weight) of `line`, kept on its receipt (`given`: 0, as an earlier part of the reply had a short skip's one point), or undefined when the reply is not under the mark. */
export function trainPay(ctx, line) {
    const { rules, lines, held, decided } = ctx.carrier ?? {};
    if (rules?.includes('trainMonths') !== true || typeof lines !== 'function' || !held || !decided) return undefined;
    const claimOf = claimReader(ctx);
    const own = claimOf(line);
    if (!own) return { points: 0 }; // (it trains nobody's skill: the command refuses it)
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
    if (!rows.has(own.skill)) return { points: 0 };
    const { month, most } = before[0] ?? stood[0] ?? checkNumbers(ctx).training;
    const were = [...rows.values()].map(each => held.of(each.raw)?.decided);
    const same = were.every(kept => Number.isSafeInteger(kept?.points)) && were.length === stood.filter(mine).length
        && sameClock(lines(), held);
    const at = [...rows.keys()].indexOf(own.skill);
    let pay = same ? were[at] : null;
    if (!pay) {
        const days = daysMoved(ctx);
        const points = skipPays(days, [...rows.values()].map(sessionsOf), { month, most }, paid.reduce((sum, kept) => sum + kept.points, 0))[at];
        pay = { points, given: points === 0 && shortSkip(days) && paid.length > 0 };
    }
    const out = { points: pay.points, ...(pay.given ? { given: true } : {}) };
    decided.keep({ ...(own.owner === 'you' ? {} : { who: own.owner }), skill: own.skill, ...out, month, most });
    return out;
}
