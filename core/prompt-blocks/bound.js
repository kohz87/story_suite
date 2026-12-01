// Story Suite v2: the one prompt host the running suite reads: the runtime binds it, and a module asks for a block's text where it builds its prompt.
// With no host bound (a module run alone) or an unknown block, the module's own fallback is the answer.

let bound = null;

/** Binds the runtime's prompt host (null unbinds). */
export function bindPromptHost(host) {
    bound = host;
}

/** The stored card setting (`cardFields`), or undefined with no host bound. */
export function boundCard() {
    return bound?.card();
}

/** The text block `id` sends now, or `fallback` when nobody can say. `values` fill its `[[name]]` tokens. */
export function promptText(id, fallback, values) {
    try {
        return bound?.text(id, values) ?? fallback;
    } catch (error) {
        console.warn(`[Story Suite] the prompt block ${id} could not be read`, error);
        return fallback;
    }
}
