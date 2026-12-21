// The check numbers this module reads (the checks module owns them: Pulse and checks › Check numbers), read from the checks settings of the
// command's context (`ctx.settings('checks')`), with the defaults of the reply's rules (the rule marks skillsPass and rankTasks). Pure apart from
// the read, which is the caller's.

import { numbersFor } from '../checks/numbers-read.js';

/** Whether the reply this command stands on was made under the rule mark skillsPass. */
export function passOn(ctx) {
    return ctx.carrier?.rules?.includes('skillsPass') === true;
}

/**
 * The check numbers for a command's context: `ctx.settings` is the host's settings reader (with an id). `pass`: skillsPass, the reply's mark unless
 * the caller was told; `ranked`: rankTasks (the default difficulty is the adept task level), only when the caller says so.
 */
export function checkNumbers(ctx, pass = passOn(ctx), ranked = false) {
    return numbersFor(typeof ctx.settings === 'function' ? ctx.settings('checks') : null, typeof ctx.chosenSettings === 'function' ? ctx.chosenSettings('checks') : null, pass, ranked);
}
