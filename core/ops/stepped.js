// Replay rule (stepped): a count a command moves by a number of steps and keeps on a track (a wound level, a strain level). The step asked for is
// stored as `by`, with `min` and `max` (null: no bound), and `value` is where the count landed live. Replay does not copy the landed number: it
// applies `by` to the count it finds there and clamps the result, so a middle delete clamps later steps as a fresh telling would. `over: true`: the
// upper bound holds this step only, so a count already past it stays where it is (training at Master). `less`: { list, name, by }, the
// top is `max` less what the item called `name` in the list at pointer `list` then says ({ field: weight }: a companion's own rank and progress); a step with
// it may also be an `add` (the count's first), and adds nothing when that item is not there. Pure.

import { valueAt } from './paths.js';

const isBound = value => value === undefined || value === null || Number.isSafeInteger(value);

/** Whether `op` carries a well-formed stepped mark: a replace with a whole-number `by`, a numeric `value`, and whole-number bounds (or none). */
export function isStepped(op) {
    return Boolean(op) && op.op === 'replace' && typeof op.path === 'string' && Number.isSafeInteger(op.by)
        && typeof op.value === 'number' && isBound(op.min) && isBound(op.max);
}

/** Whether `op` is a count's first step that carries its track (`less`): an `add` with a whole-number `by`. */
export const isFirstStep = op => op?.op === 'add' && Boolean(op.less) && Number.isSafeInteger(op.by) && typeof op.value === 'number';

const low = text => String(text ?? '').trim().toLowerCase();

// The top of the track on `state`: `max`, less what `less` names there; null when that is not there.
function topOf({ max, less }, state) {
    if (!less || !Number.isSafeInteger(max)) return max;
    const list = valueAt(state, less.list);
    const item = Array.isArray(list) ? list.find(each => low(each?.name) === low(less.name)) : null;
    if (!item) return null;
    return Object.entries(less.by).reduce((top, [field, weight]) => top - (Number.isSafeInteger(item[field]) ? item[field] * weight : 0), max);
}

/** The value a stepped `{ by, min, max }` comes to from the count at `now` (a count not there counts from 0), kept between its bounds (`state`: what `less` is read from). */
export function steppedValue({ by, min, max: most, over, less }, now, state = null) {
    const max = topOf({ max: most, less }, state);
    const base = Number.isSafeInteger(now) ? now : 0;
    if (less && max === null) return base; // (what the count is about is gone: the reply that made it was deleted)
    let value = base + by;
    if (Number.isSafeInteger(min) && value < min) value = min;
    if (Number.isSafeInteger(max) && value > max) value = over === true && by > 0 ? Math.max(base, max) : max;
    return value;
}

/** The replace that a stepped op becomes when replay finds the count at `now`: its value is `steppedValue`, and its `was` is `now` (none when not there). */
export function steppedMove(op, now, state = null) {
    const moved = { ...op, value: steppedValue(op, now, state) };
    if (Number.isSafeInteger(now)) moved.was = now;
    else delete moved.was;
    return moved;
}
