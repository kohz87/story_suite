// A companion's condition in NPC State: the record's `condition` (wounds, strain, shield) read through the skills module's rules, and written with
// the changed parts marked, so a replay takes only a deleted reply's own change away. Pure apart from the write.

import { conditionOf } from '../skills/condition-state.js';
import { markChanged } from '../skills/condition-hit-run.js';

/** The condition a person's record keeps (unhurt and fresh when it has none). */
export function readPersonCondition(record) {
    return conditionOf(record?.condition);
}

/** Writes `next` as person `id`'s condition in the people draft, marking what moved (`prev` is what it was). */
export function writePersonCondition(ctx, domain, id, prev, next) {
    ctx.draft(domain).npcs[id].condition = next;
    markChanged(ctx, domain, `/npcs/${id}/condition`, prev, next);
}
