// Story Director v2, part **cast**: keeping the planner's calls and answers by key.

/**
 * The plans being asked for or already answered, by key. A plan is asked for after a reply, in the background, and read before a later
 * one (ready.js: a reply never waits); a swipe, a Re-read or a second look at the same key finds the same answer, so who the cast brings
 * does not change with a rewrite of the scene. The calls run one after another (the host takes one call at a time from a module).
 * A plan still being asked for is never forgotten or replaced (its call is paid for): only a finished one is dropped or trimmed. In
 * memory only (a reload asks again). `size`: how many finished ones are kept.
 */
export function createPlans({ size = 24 } = {}) {
    const held = new Map();
    const trim = () => {
        for (const [key, entry] of held) {
            if (held.size <= size) return;
            if (entry.status !== 'pending') held.delete(key);
        }
    };
    let line = Promise.resolve();
    return {
        /** Starts `run()` for `key` (after the calls before it) unless it is there already. Returns the entry `{ status: 'pending' | 'done' | 'failed', result, promise }`. */
        start(key, run) {
            if (held.has(key)) return held.get(key);
            const entry = { status: 'pending', result: null, promise: null };
            entry.promise = line.then(run).then(result => {
                entry.status = 'done';
                entry.result = result;
            }, () => { entry.status = 'failed'; });
            line = entry.promise;
            held.set(key, entry);
            trim();
            return entry;
        },
        peek: key => held.get(key) ?? null,
        /** Forgets the finished plan for `key`; true when one was forgotten (a plan still pending stays). */
        drop: key => held.get(key)?.status !== 'pending' && held.delete(key),
        /** Every plan in flight has settled (for tests). */
        async idle() { await Promise.all([...held.values()].map(entry => entry.promise)); },
        clear: () => {
            held.clear();
            line = Promise.resolve();
        },
        get size() { return held.size; },
    };
}
