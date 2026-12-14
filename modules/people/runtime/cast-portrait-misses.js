// The pack pictures that could not be read, or filed on the server, this session: a miss is tried again after a few minutes (a slow or busy moment must not leave a
// person without their picture until the page reloads), at most a few times, and the last miss is kept with its reason for Diagnostics.
// Pure: the clock is injected; nothing is stored beyond the page session.

export const MISS_RETRY_MS = 5 * 60 * 1000;
export const MISS_TRIES = 3;

/**
 * `now`: () => milliseconds. Returns { blocks(key), note(key, info), given(key), last(chatKey), clear() }: `blocks` is true while a miss for `key` is
 * younger than `retryMs` or has been tried `tries` times; `note` counts a miss ({ chatKey, name, file, reason }); `given` forgets a key that was read
 * after all; `last` is the newest miss of that chat as { name, file, reason, tries, stopped } or null (`stopped`: not asked for again until the chat is opened again).
 */
export function createPortraitMisses({ now = () => Date.now(), retryMs = MISS_RETRY_MS, tries = MISS_TRIES } = {}) {
    const misses = new Map();
    let newest = null;
    return {
        blocks(key) {
            const miss = misses.get(key);
            return Boolean(miss) && (miss.tries >= tries || now() - miss.at < retryMs);
        },
        note(key, info = {}) {
            const tried = (misses.get(key)?.tries ?? 0) + 1;
            misses.set(key, { at: now(), tries: tried });
            newest = { key, chatKey: String(info.chatKey ?? ''), name: String(info.name ?? '').slice(0, 80), file: String(info.file ?? '').slice(0, 80), reason: String(info.reason ?? 'it could not be read').slice(0, 120), tries: tried };
        },
        given(key) {
            misses.delete(key);
            if (newest?.key === key) newest = null;
        },
        last(chatKey) {
            if (!newest || newest.chatKey !== String(chatKey ?? '')) return null;
            const { name, file, reason, tries: tried, key } = newest;
            // (a miss at the dossier's making is never blocked: the next sync reads the picture again at once)
            return { name, file, reason, tries: tried, stopped: tried >= tries && !String(key).includes('|new:') };
        },
        clear() {
            misses.clear();
            newest = null;
        },
    };
}
