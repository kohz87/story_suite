// Story Director v2, part **notebookCall**: the made-up secret call (setting `ready.on`, read, not its own). After a reply it may ask the background model for one secret
// for someone the story has met (hook.js, prompt.js, answer.js) and stores it through the notebook part's `director.notebook.made`. It keeps only its guards, in memory; its hook
// also hides the SECRET and CLUE lines and the stored made-up secrets not told yet in Diagnostics › Model calls (answer.js), whatever the switch says.

import { hideNotebook } from './answer.js';
import { hideClue } from '../notebook/clue-line.js';
import { createCallHook } from './hook.js';

const NOTEBOOK = 'notebook';

// The made-up texts of the head state that are not told yet (the notebook domain: `made[id] = { text, clues }`, `marks[id] = { s }`).
function untold(state) {
    const slice = state?.domains?.[NOTEBOOK];
    const made = slice && typeof slice.made === 'object' && slice.made ? slice.made : {};
    const marks = slice && typeof slice.marks === 'object' && slice.marks ? slice.marks : {};
    const edits = slice && typeof slice.edits === 'object' && slice.edits ? slice.edits : {};
    // (an edited text replaces the written one for the notebook's readers, a pack secret's too: it is as hidden as it)
    return [
        ...Object.entries(made).filter(([id]) => marks[id]?.s !== 'told').flatMap(([, row]) => [row?.text, ...(Array.isArray(row?.clues) ? row.clues : [])]),
        ...Object.entries(edits).filter(([key]) => marks[key]?.s !== 'told').map(([, text]) => text),
    ];
}

/** director.notebookCall.status() → null while Let people tell their secrets is off, else { made, told, calls, stored, failed }: counts only (the made-up secrets kept, how many are told, and this session's calls). */
const statusOf = hook => (state, args = {}, tools = null) => {
    if (tools?.settings?.()?.on !== true) return null;
    const slice = state?.domains?.[NOTEBOOK];
    const made = Object.keys(slice?.made ?? {});
    return { made: made.length, told: made.filter(id => slice?.marks?.[id]?.s === 'told').length, ...hook.stats() };
};

/** The part with its own guards (`hook`); tests make one each, the module uses `part`. */
export const createPart = (hook = createCallHook()) => ({
    queries: { 'director.notebookCall.status': statusOf(hook) },
    // (Model calls and the Inspector show no clue's or sign's words either: the Story reply's prompt carries them)
    hooks: { afterReply: hook.afterReply, redactCalls: (text, field, state) => hideClue(hideNotebook(text, untold(state), hook.busy())) },
    settings: { defaults: {}, schema: {}, reads: { on: 'ready.on' } },
});
const hook = createCallHook();
export const part = createPart(hook);
export { hook as notebookCallHook };
