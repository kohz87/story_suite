// The reader-only rule for edits.

import { E } from '../stacks.js';

// A reader edit is never a story line or a nested module call.
export function byReader(ctx) {
    if (ctx.cause !== 'ui' || ctx.caller !== null) ctx.fail('REFUSED', E.onlyReader);
}
