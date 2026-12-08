// The grammar lines the host sends per kind and the kinds entries built from them.
import { FEATURE_NOTES } from '../../meters/npc-meters-config.js';
import { KINDS } from './handlers.js';
import { blockText } from '../../../../core/prompt-blocks/block-text.js';
import { NPC_GRAMMAR_PROMPT_BLOCKS } from '../../grammar-prompt-blocks.js';

// ---- the host's side: grammar lines, the label parser and the player's view ----

// One short grammar line per kind (the blocks `npc-state.line.lie|know|taste|tie`, ../../grammar-prompt-blocks.js), sent only while the notes feature is on
// (the host leaves a kind's grammar out when its feature is off). Each is a function read when the prompt is built, so a reader's edit applies.
// {{user}} is the host's macro, filled in static parts. Each line says when to write it and gives one example in the same grammar.
const GRAMMAR = Object.freeze(Object.fromEntries(['lie', 'know', 'taste', 'tie'].map(kind => [kind, () => blockText(NPC_GRAMMAR_PROMPT_BLOCKS, `npc-state.line.${kind}`)])));

/** The `kinds` entries for the host: every note kind handled by `capture` and behind the notes feature. */
// (rule mark npcFirst, owner 7 Dec) a milestone or note line follows the reply's npc lines written before it (moved behind its present lines), so it finds someone that reply makes.
export const NPC_FIRST = Object.freeze({ rule: 'npcFirst', after: Object.freeze(['npc']) });
export const noteKinds = capture => Object.fromEntries(Object.keys(KINDS).map(kind => [kind, { grammar: GRAMMAR[kind], apply: capture, feature: FEATURE_NOTES, after: ['time'], afterMarked: NPC_FIRST }]));
export const isNoteKind = kind => Object.hasOwn(KINDS, kind);
export const noteField = kind => KINDS[kind]?.field ?? null;
