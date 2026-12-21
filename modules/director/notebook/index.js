// Story Director v2, part **notebook**: every secret the Director may ask for, behind the same switch as ready (Let people tell their secrets, `ready.on`).
// Pack secrets are read where they are (the dossier, NPC State's told and set aside); the story's own made-up secrets, the reader's edits and the marks of
// made-up secrets told or set aside are kept here (domain.js). At most three to five people's next secrets are live (read.js, ready's setting `live`); ready asks for one of those, a
// made-up one told by a `~ told` line (told-line.js). Clues may come before a secret, in the world pulse's place (clues.js; a `~ clue` line says one was shown,
// clue-line.js). Off: it stores nothing, its queries answer null and no prompt changes.

import { clueCheck } from './clue-line.js';
import { commands } from './commands.js';
import { notebookDomain } from './domain.js';
import { queries } from './queries.js';
import { toldLine } from './told-line.js';

export const part = {
    domains: { notebook: notebookDomain },
    commands,
    kinds: { told: { grammar: '', heads: ['~ told'], apply: toldLine }, clue: { grammar: '', heads: ['~ clue'], apply: clueCheck } },
    queries,
    // (no switch of its own: ready's, and its count of live secrets; the world pulse's mode, which tells the clues)
    settings: { reads: { on: 'ready.on', live: 'ready.live', pulse: 'pulse.mode' } },
};
