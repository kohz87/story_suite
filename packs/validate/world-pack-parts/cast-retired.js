// The job: the retired cast fields (`level` and `join`, which packs still carry from before). A pack that has one is accepted, the field is
// ignored, and a warning says it is not used any more; the rest of the person and the pack load as before. Pure.

export const RETIRED_CAST_KEYS = Object.freeze(['level', 'join']);

/** Adds one warning per retired field `record` carries (`warn(code, path, message)`, the pack's warning list), under the person's `path`. */
export function noteRetiredCastFields(record, path, warn) {
    for (const key of RETIRED_CAST_KEYS) {
        if (Object.hasOwn(record, key)) warn('RETIRED_FIELD', `${path}.${key}`, `"${key}" is not used any more and is ignored.`);
    }
}
