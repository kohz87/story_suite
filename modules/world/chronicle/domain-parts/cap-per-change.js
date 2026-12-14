// A cap the chronicle's validator reads per change (the `rev` of the receipt that last wrote each row). Every change leaves a table within its cap (prune, or a refusal),
// but a rebuild after a deleted or reread reply also keeps what that reply had pruned or ended, so the whole table may then hold more until the next change prunes it
// (docs/v2/SPEC.md §2.2 rule a). A count over the whole table would refuse a later reply for that, and its world step would be lost; rows of ONE change past the cap are nothing a deletion makes. Pure.

import { isRecord } from './shared-basics.js';

/** Whether one change wrote more than `cap` of `rows` (each with its `rev`). */
export function overCap(rows, cap) {
    if (rows.length <= cap) return false;
    const counts = new Map();
    for (const row of rows) {
        const rev = isRecord(row) ? row.rev : undefined;
        counts.set(rev, (counts.get(rev) ?? 0) + 1);
        if (counts.get(rev) > cap) return true;
    }
    return false;
}
