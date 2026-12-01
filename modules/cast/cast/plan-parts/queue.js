// Story Director v2, part **cast**: keeping the planner's calls and answers by key.

/**
 * The plans being asked for or already answered, by key. A plan is asked for after a reply, in the background, and read before a later
 * one (ready.js: a reply never waits); a swipe, a Re-read or a second look at the same key finds the same answer, so who the cast brings
 * does not change with a rewrite of the scene. The calls run one after another (the host takes one call at a time from a module).
 * A run that answers `{ dropped: true }` (it made way for a call the reply waits on) is forgotten, as if never asked. In memory only
 * (a reload asks again). `size`: how many are kept.
 */
export function createPlans({ size = 24 } = {}) {
    const held = new Map();
    const trim = () => { while (held.size > size) held.delete(held.keys().next().value); };
    let line = Promise.resolve();
    return {
        /** Starts `run()` for `key` (after the calls before it) unless it is there already. Returns the entry `{ status: 'pending' | 'done' | 'failed', result, promise }`. */
        start(key, run) {
            if (held.has(key)) return held.get(key);
            const entry = { status: 'pending', result: null, promise: null };
            entry.promise = line.then(run).then(result => {
                entry.status = 'done';
                entry.result = result;
                if (result?.dropped && held.get(key) === entry) held.delete(key);
            }, () => { entry.status = 'failed'; });
            line = entry.promise;
            held.set(key, entry);
            trim();
            return entry;
        },
        peek: key => held.get(key) ?? null,
        /** Forgets the plan for `key`. */
        drop: key => { held.delete(key); },
        /** Every plan in flight has settled (for tests). */
        async idle() { await Promise.all([...held.values()].map(entry => entry.promise)); },
        clear: () => {
            held.clear();
            line = Promise.resolve();
        },
        get size() { return held.size; },
    };
}
