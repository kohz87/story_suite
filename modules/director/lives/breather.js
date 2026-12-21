// A quiet moment (a beat of the world pulse): after a long run of tension, one reply where nothing is asked and the scene may rest. Read from the pulse's own
// kept results alone (nothing stored): the reply before was the last of a fight, or the last of a run of requests one of which the narrator held back for
// danger, or the last five replies each had a request or a word. The quiet moment is itself a result, so it ends the run and is told once for it.

const RUN = 5;
const QUIET = 'BREATHER';   // (the kind a quiet moment is kept under)

/** The line of a quiet moment. */
export const breatherLine = () => 'A quiet moment, if the scene allows it: nothing need press for now. The scene may rest with one small calm thing of the place, a sound, a smell, the light or the weather; nothing new needs to begin.';

// Whether one of the Director's `count` newest requests (by its count; a telling nobody asked for is no request) was held back for danger.
function heldForDanger(ready, count) {
    const rows = Object.values(ready?.rows && typeof ready.rows === 'object' ? ready.rows : {}).filter(row => Number.isSafeInteger(row?.turn) && row.own !== true);
    return rows.sort((a, b) => b.turn - a.turn).slice(0, count).some(row => row.out === 'held:danger');
}

/**
 * Whether the run of tension before this reply asks for a quiet moment. `before`: the pulse's earlier results, oldest first; `isWord(entry)`: a word of the
 * people you know; `ready`: the Director's requests (read only).
 */
export function tenseBefore(before, isWord, ready) {
    const last = before.at(-1);
    if (!last) return false;
    if (last.kind === 'SKIP' && last.skipped === 'fight') return true;
    const asked = entry => entry?.kind === 'SKIP' && entry.skipped === 'asked';
    // (the replies just before that were asked for something, each its own request: a hold for danger among them, and the narrator asked again, ends here)
    const lastAsk = before.findLastIndex(entry => !asked(entry));
    if (asked(last) && heldForDanger(ready, before.length - 1 - lastAsk)) return true;
    const run = before.slice(-RUN);
    return run.length === RUN && run.every(entry => asked(entry) || (isWord(entry) && entry.kind !== QUIET));
}
