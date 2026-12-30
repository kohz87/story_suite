// How long a reply may stay busy, and how long a send waits for Assist or for what the turn's `prepare` loads.

// A reply that never ends (no MESSAGE_RECEIVED, GENERATION_ENDED or STOPPED) stops counting as in progress
// after this long, so Story Suite's own model calls on the chat's connection are not held up for good.
export const REPLY_BUSY_MAX_MS = 5 * 60_000;
// How long a send waits for the Assist safety net still reading the last reply (MODULES §F123): briefly.
// Lines that come later are kept on that reply and applied on the next one, right after its own lines.
export const ASSIST_WAIT_MS = 1500;
// The same wait while a separate model keeps the people notes: the next reply needs them, so a quick send waits longer; and longer still when it keeps
// the items and mounts too, as a gain that comes after the send cannot be used.
export const TRACKER_WAIT_MS = Object.freeze({ notes: 30000, items: 60000 });
// How long what `prepare` loads (the RPG's code, rpg-lazy.js, and the pack checker) may take before a reply or a chat goes on without it:
// a stalled import never holds a generation or a chat open.
export const PREPARE_WAIT_MS = 4000;
