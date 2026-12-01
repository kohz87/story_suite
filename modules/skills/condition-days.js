// The whole story days the clock moved in this reply (for downtime training and for healing by time): the Director's clock at the reply's start
// (`director.replyClock`) against the clock now (`ctx.time()`), in minutes. 0 with no clock. Moved here from train-command.js (step b).

import { ask } from './ask.js';

const DAY = 1440;

/** The whole days since the reply began; 0 when either clock is unknown. */
export function daysMoved(ctx) {
    const sid = ctx.reply?.sid ?? null;
    const start = ask(ctx, 'director.replyClock', { sid }).value?.minutes;
    const now = typeof ctx.time === 'function' ? ctx.time() : null;
    return Number.isInteger(start) && Number.isInteger(now) ? Math.max(0, Math.floor((now - start) / DAY)) : 0;
}
