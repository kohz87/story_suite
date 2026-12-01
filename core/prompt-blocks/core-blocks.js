// Story Suite v2: the core's own prompt blocks, the static header and the <Changes> block's instructions (what core/prompt-parts/static.js sends first).
// The marker line and the envelope are code-read: their blocks are read-only formats. The prose around them is wording the reader may edit.
// The default texts are the static prompt's current bytes; `[[name]]` values (see fill.js) are passed by the code that sends them.

import { STATIC_MARKER, HAPPENED } from '../prompt-parts/markers.js';

const EMPTY_BLOCK = '<Changes></Changes>';

const block = (id, title, kind, text, values) => Object.freeze({ id, module: 'core', title, kind, text, ...(values ? { values } : {}) });

export const CORE_PROMPT_BLOCKS = Object.freeze([
    block('core.header.marker', 'Header line (read by code)', 'format', STATIC_MARKER),
    block('core.header.facts', 'Facts, numbers and notes', 'wording',
        "Code keeps this story's facts and numbers; you narrate. A note starting [[happened]] has just happened: tell it in the scene, keep its numbers, do not write it again as a change.",
        () => ({ happened: HAPPENED })),
    block('core.changes.intro', 'Changes: the lead-in', 'wording',
        'At the very end of your reply, after the story, list what changed in one block (outside any thinking, once; it counts toward no length limit):'),
    block('core.changes.envelope', 'Changes: the block (read by code)', 'format', ['<Changes>', 'op kind Name — what happened | label: value', '</Changes>'].join('\n')),
    block('core.changes.ops', 'Changes: the operations', 'wording',
        'op: + new or gained, - gone or lost, ~ changed, ! happened, ? asks code to decide (a check, a roll). One change per line, only the kinds below; leave out what did not change; when nothing changed, still write the block, empty: [[empty]].',
        () => ({ empty: EMPTY_BLOCK })),
    block('core.changes.only-block', 'Changes: no other blocks', 'wording', 'This is the only block you write: no state, inventory or party blocks.'),
    block('core.card.heading', 'The reader\'s own card fields', 'wording',
        'The reader also wants these kept up to date; keep each true as the story goes:'),
    block('core.changes.kinds-head', 'Changes: the list of kinds', 'wording', 'Kinds:'),
]);
