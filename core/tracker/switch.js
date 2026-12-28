// Whether a separate model keeps the people notes, and NPC State's part of its prompt: bound once by the host, read by whoever builds a prompt.

const bound = { on: null, people: null };

/** Binds what is given: `on()` → the reader's switch, `people()` → { rules, context, dossiers } (NPC State's instructions and the people it knows). */
export function bindTracker(parts = {}) {
    Object.assign(bound, parts);
}

/** True while the reader has a separate model keep the people notes, thoughts and choices. */
export function trackerOn() {
    try { return bound.on?.() === true; } catch { return false; }
}

/** NPC State's part of the tracking prompt, or null while it has none. */
export function trackerPeople() {
    try { return bound.people?.() ?? null; } catch { return null; }
}
