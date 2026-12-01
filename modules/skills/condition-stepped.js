// The stepped mark of one condition count (wounds, strain), for the reader or a companion: a step is stored as asked and clamped where replay
// lands it (core ops/stepped.js), so a deleted reply leaves the later steps as a fresh telling would. A zero step marks nothing. Pure apart from the mark.

/** Marks the count at `path` of `domain` (a path inside the domain, e.g. '/condition/wounds') as moved by `steps` on the track 0..`max`. */
export function stepCondition(ctx, domain, path, steps, max) {
    if (!Number.isSafeInteger(steps) || steps === 0) return;
    ctx.stepped?.(domain, path, steps, { min: 0, max });   // (a bare ctx in a unit test has none, as with ctx.absolute)
}
