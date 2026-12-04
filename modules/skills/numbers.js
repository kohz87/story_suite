// The check numbers this module reads (the checks module owns them: Pulse and checks › Check numbers), read from the checks settings of the
// command's context (`ctx.settings('checks')`). Pure apart from the read, which is the caller's.

import { numbersOf } from '../checks/numbers-read.js';

/** The check numbers for a command's context: `ctx.settings` is the host's settings reader (with an id). */
export function checkNumbers(ctx) {
    return numbersOf(typeof ctx.settings === 'function' ? ctx.settings('checks') : null);
}
