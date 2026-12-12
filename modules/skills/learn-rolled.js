// A story's `+ skill` line for a skill a roll added (rule mark rollTeaches): while the row still reads as the roll wrote it, the line's description and cost
// go on it and a higher rank raises it, keeping the practice it has. Without the mark, or once the skill is described, the line is refused as before.

import { asRolled } from './ordinary.js';
import { NEXT } from './progress.js';
import { standingOf } from './row.js';

/** Fills `row` in from the checked `fields` of a `+ skill` line: → the row as it is then, or null when this line may not (it is refused then). */
export function fillRolled(ctx, slice, row, fields) {
    if (ctx.carrier?.rules?.includes('rollTeaches') !== true || !asRolled(row)) return null;
    const up = Math.max(0, (fields.rank ?? 0) - standingOf(row).rank);
    // (counted, and passed over on replay when the reply whose roll added the skill is gone)
    ctx.ifThere('skills', `/skills/${row.id}`);
    slice.skills[row.id] = { ...row, description: fields.description || row.description, cost: fields.cost ?? row.cost, points: row.points + up * NEXT };
    return slice.skills[row.id];
}
