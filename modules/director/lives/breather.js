// A quiet moment (a beat of the world pulse): after a long run of tension, one reply where nothing is asked and the scene may rest. Read from the pulse's own
// kept results alone (nothing stored): the reply before was the last of a fight, or a request the narrator held back for danger, or the last five replies each
// had a request or a word. The quiet moment is itself a result, so it ends the run and is told once for it.

const RUN = 5;
const QUIET = 'BREATHER';   // (the kind a quiet moment is kept under)

/** The line of a quiet moment. */
export const breatherLine = () => 'A quiet moment: nothing presses for now. Let the scene rest with one small calm thing of the place, a sound, a smell, the light or the weather; nobody is asked for anything and nothing new begins.';

// The newest row of the Director's requests (by its count), held back for danger.
function heldForDanger(ready) {
    const rows = Object.values(ready?.rows && typeof ready.rows === 'object' ? ready.rows : {}).filter(row => Number.isSafeInteger(row?.turn));
    const newest = rows.reduce((last, row) => (!last || row.turn > last.turn ? row : last), null);
    return newest?.out === 'held:danger';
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
    if (asked(last) && heldForDanger(ready)) return true;
    const run = before.slice(-RUN);
    return run.length === RUN && run.every(entry => asked(entry) || (isWord(entry) && entry.kind !== QUIET));
}
