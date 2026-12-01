// Rule (k), a conditional block (SPEC §2.2): a command whose changes only make sense while what it found is still so (ctx.whileSame) has
// that stored on its block's first change, as `while: [{ path, is }]` (`is` left out: nothing was there; `has`: the list there holds that item). Replay asks it once for the whole block. Pure.

import { valueAt } from './paths.js';
import { equal } from './json.js';

/** Whether the block `ops` carries a condition. */
export const isConditional = ops => ops.some(op => Array.isArray(op?.while));

/** Whether every condition the block `ops` carries holds on `state`, the state before the block (true for a block with none). */
export function conditionsHold(state, ops) {
    return ops.every(op => !Array.isArray(op?.while) || op.while.every(each => {
        const now = valueAt(state, each?.path);
        if (each && Object.hasOwn(each, 'has')) return Array.isArray(now) && now.some(item => equal(item, each.has));
        return each?.is === undefined || now === undefined ? now === each?.is : equal(now, each.is);
    }));
}
