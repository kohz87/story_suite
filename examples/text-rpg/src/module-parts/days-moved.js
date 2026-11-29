// How far the story clock has moved in the reply being read, in whole days: what `~ train` counts (`+ downtime` counts from the clock as replayed: reply-start.js).
import { diceBefore } from './dice-source.js';

/** The whole days from the clock of the reply's dice step to the clock now (below 0 if it went back), or null when either is unknown. */
export function daysMoved(ctx) {
    const start = diceBefore(ctx.reply?.index, ctx.receipts(), ctx.standingReceipts ?? [])?.clock;
    const now = ctx.time?.();
    return Number.isInteger(start) && Number.isInteger(now) ? Math.floor((now - start) / 1440) : null;
}
