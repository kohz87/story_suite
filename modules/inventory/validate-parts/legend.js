// Tells whether a legendary has been earned, from the reply being read or from the chat's record.

// Legendary from the story's own words: only when the same reply also completes a quest. Whoever knows that answers `story.legendaryEarned` for the reply; nothing answering is no.
export function legendaryEarned(ctx) {
    try { if (ctx.query('story.legendaryEarned', {}) === true) return true; } catch { /* nothing answers */ }
    // Once earned it lasts: a quest completed (`inventory.legendEarned`, derived from the record).
    try { return ctx.query('inventory.legendEarned', {}) === true; } catch { return false; }
}

/** Whether legendary has been earned in this chat's record up to the reply asking: a quest the Director's threads say ended `done`. */
export function legendEarned(tools) {
    try {
        const threads = tools?.query?.('director.threads', { kind: 'quest' });
        return Array.isArray(threads) && threads.some(thread => thread?.kind === 'quest' && thread.ended?.outcome === 'done');
    } catch { return false; }
}
