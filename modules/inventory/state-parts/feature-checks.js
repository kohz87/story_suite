// Asking whether a feature is on for a handler or view.

/** Whether a feature is on for this handler (or view): on when the host has no Features API. */
export function featureOn(ctx, id) {
    try {
        return typeof ctx?.feature === 'function' ? ctx.feature(id) !== false : true;
    } catch {
        return true;
    }
}
