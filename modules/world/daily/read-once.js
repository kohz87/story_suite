// World events, the daily step: a pack's texts are read over and over (every rule, every place, every day of a skip), and the reading of a text never changes: kept after the first time.

const MAX = 5000;   // texts kept per reader; past it the reader starts again (a narrator's own texts pass through here too)

/** `read(text)` that reads each string once and hands out the same frozen result after. */
export function readOnce(read) {
    const kept = new Map();
    return text => {
        if (typeof text !== 'string') return read(text);
        let out = kept.get(text);
        if (out === undefined) {
            out = read(text);
            if (out && typeof out === 'object') Object.freeze(out);
            if (kept.size >= MAX) kept.clear();
            kept.set(text, out);
        }
        return out;
    };
}

/** `read(owner, key)` kept per owner object (a built map, which never changes once built) and string key. */
export function readOncePer(read) {
    const owners = new WeakMap();
    return (owner, key) => {
        if (typeof key !== 'string') return read(owner, key);
        let kept = owners.get(owner);
        if (!kept) owners.set(owner, kept = new Map());
        let out = kept.get(key);
        if (out === undefined) {
            out = read(owner, key);
            if (out && typeof out === 'object') Object.freeze(out);
            kept.set(key, out);
        }
        return out;
    };
}
