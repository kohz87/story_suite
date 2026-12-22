// Replay rule (stepped): a count a command moves by a number of steps and keeps on a track (a wound level, a strain level). The step asked for is
// stored as `by`, with `min` and `max` (null: no bound), and `value` is where the count landed live. Replay does not copy the landed number: it
// applies `by` to the count it finds there and clamps the result, so a middle delete clamps later steps as a fresh telling would. `over: true`: the
// upper bound holds this step only, so a count already past it stays where it is (training at Master). Pure.

const isBound = value => value === undefined || value === null || Number.isSafeInteger(value);

/** Whether `op` carries a well-formed stepped mark: a replace with a whole-number `by`, a numeric `value`, and whole-number bounds (or none). */
export function isStepped(op) {
    return Boolean(op) && op.op === 'replace' && typeof op.path === 'string' && Number.isSafeInteger(op.by)
        && typeof op.value === 'number' && isBound(op.min) && isBound(op.max);
}

/** The value a stepped `{ by, min, max }` comes to from the count at `now` (a count not there counts from 0), kept between its bounds. */
export function steppedValue({ by, min, max, over }, now) {
    const base = Number.isSafeInteger(now) ? now : 0;
    let value = base + by;
    if (Number.isSafeInteger(min) && value < min) value = min;
    if (Number.isSafeInteger(max) && value > max) value = over === true && by > 0 ? Math.max(base, max) : max;
    return value;
}

/** The replace that a stepped op becomes when replay finds the count at `now`: its value is `steppedValue`, and its `was` is `now` (none when not there). */
export function steppedMove(op, now) {
    const moved = { ...op, value: steppedValue(op, now) };
    if (Number.isSafeInteger(now)) moved.was = now;
    else delete moved.was;
    return moved;
}
