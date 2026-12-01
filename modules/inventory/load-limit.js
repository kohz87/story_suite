// The reader's fixed load limit (B3, bag-engine item 6): the load the reader's own things may weigh before the mounts and carts that travel
// with them add to it. It replaces the strength-based capacity for the reader; no stat sets it any more. Pure.

/** The fixed load: the default is what a reader of default strength carried (10 + 2 × 10 = 30), the setting is held to [min, max]. */
export const LOAD_LIMIT = Object.freeze({ default: 30, min: 1, max: 500 });

/** The fixed load a setting value gives: a whole number (or a text of digits) held to [min, max], rounded; anything else is the default. */
export function loadLimitOf(value) {
    const said = typeof value === 'number' ? value : typeof value === 'string' && /^\s*\d+\s*$/.test(value) ? Number(value) : NaN;
    if (!Number.isFinite(said)) return LOAD_LIMIT.default;
    return Math.min(LOAD_LIMIT.max, Math.max(LOAD_LIMIT.min, Math.round(said)));
}
