// Whether a check gets its skill part (its "shape"). A fresh play uses the Skills switch. A Re-read of a check keeps the shape its first play
// recorded: the result of the check with the same request (its `request` and `skill` fields, found in ctx.standingReceipts), so turning Skills off
// does not drop a bonus that was rolled, and turning it on does not add one that was not. A Re-read with no such receipt uses the switch.
// `refuse` says the check must refuse with FEATURE_OFF, so the bus runs it again with the features it had when played.

/** → { enabled, refuse } for the check whose request hashes to `request`; `kept` is the id of the receipt the bus kept for this line (ctx.receiptId): a line edited since its first play has none, so it is a fresh play. */
export function skillShape(ctx, request, kept) {
    const switchOn = typeof ctx.feature === 'function' && ctx.feature('skills.enabled') === true;
    const found = Array.isArray(ctx.standingReceipts)
        ? ctx.standingReceipts.filter(receipt => typeof kept === 'string' && receipt?.id === kept).map(receipt => receipt?.data?.v2).find(v2 => typeof v2?.key === 'string' && v2.key.startsWith('check:') && v2.result?.request === request)
        : undefined;
    if (!found) return { enabled: switchOn, refuse: false };
    const had = found.result.skill === true;
    return { enabled: had, refuse: had && !switchOn };
}
