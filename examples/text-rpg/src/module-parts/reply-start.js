// The story clock as the reply being read began, as replayed now (the state before its lines, kept through a Continue): what `+ downtime` counts days from. Not the dice step's clock, which keeps its old minute after an earlier reply is edited and read again.

/** The minutes (the Director's `director.replyClock`), or null with no story clock. */
export function replyStartClock(ctx) {
    try {
        const minutes = ctx.query?.('director.replyClock', { sid: ctx.reply?.sid })?.minutes;
        return Number.isInteger(minutes) ? minutes : null;
    } catch {
        return null; // (no Director: no story clock)
    }
}
