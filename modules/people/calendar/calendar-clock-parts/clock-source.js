// The story-clock source, its one-pass memo and a pinned clock: where the Story Director clock is set and read.

// (v2) Hosted by Story Block v2, the story's date can come from Story Director's clock: runtime-entry.js sets a
// source that answers { minutes, calendar } (its `director.time` minutes and `director.calendar` config)
// or null (no host, no Story Director, or no date set yet). Without
// a source, or when it answers null, nothing here runs and the dates are Delta's own (v1).
let storyClockSource = null;

export function setStoryClockSource(source = null) {
    storyClockSource = typeof source === 'function' ? source : null;
}

// (1.10.1) One synchronous pass over every dossier (a chat state's normalization) asks for the story's
// clock once, not twice per dossier: each ask is two Story Block queries. Nothing can move the clock
// inside a synchronous pass, so every dossier sees the same answer it would have got on its own.
let storyClockMemo = null;

/**
 * Runs `task` (synchronous) as one pass. With `clock` given (`{ minutes, calendar }`, or null for none) the pass is pinned to it: work that belongs
 * to one reply (its own step, a scan of it) dates by that reply, never by the clock the head stands on now.
 */
export function withStoryDateMemo(task, ...clock) {
    if (storyClockMemo && !clock.length) return task();
    const outer = storyClockMemo;
    storyClockMemo = clock.length ? { read: true, clock: clock[0] ?? null, pinned: true } : { read: false, clock: null };
    try { return task(); }
    finally { storyClockMemo = outer; }
}

export function storyClockPinned() {
    return storyClockMemo?.pinned === true;
}

export function readStoryClock() {
    if (storyClockMemo?.read) return storyClockMemo.clock;
    if (!storyClockMemo) return storyClockSource ? storyClockSource() : null;
    storyClockMemo.read = true;
    try { storyClockMemo.clock = storyClockSource ? storyClockSource() : null; } catch { storyClockMemo.clock = null; }
    return storyClockMemo.clock;
}
