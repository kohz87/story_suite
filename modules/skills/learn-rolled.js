// A story's `+ skill` line with a description, for a skill an earlier reply's roll added (rule mark rollTeaches): while the row still has its ready-made
// description, the story's skill takes its place, with the line's words, cost and rank (never a lower one) and the practice there was. It is a row of
// its own, so it stays when the reply of the roll is deleted. Without the mark, with no description, or once the skill is described, the line is refused as before.

import { asRolled } from './ordinary.js';
import { skillRow, standingOf } from './row.js';
import { idFrom } from '../world/writes.js';

/** Puts the skill of the checked `fields` in the place of `row`: → the new row, or null when this line may not (it is refused then). */
export function fillRolled(ctx, slice, row, fields) {
    if (ctx.carrier?.rules?.includes('rollTeaches') !== true || !fields.description || !asRolled(row)) return null;
    const { rank, progress } = standingOf(row);
    const id = idFrom(ctx, 'sk', slice.skills);
    // (a plain removal, with no count: passed over on replay when the row is gone)
    ctx.absolute('skills', `/skills/${row.id}/points`);
    delete slice.skills[row.id];
    // (a + skill line with no cost reads as free: the row's own stays)
    const cost = fields.cost && fields.cost !== 'free' ? fields.cost : row.cost;
    slice.skills[id] = skillRow({ id, name: row.name, description: fields.description, cost, rank: Math.max(rank, fields.rank ?? 0), progress });
    return slice.skills[id];
}
