// Story Director v2, tracker part (note): the Director kinds' grammar lines.

import { blockText } from '../../../../core/prompt-blocks/block-text.js';
import { TRACKER_PROMPT_BLOCKS } from '../prompt-blocks.js';

/**
 * The Director kinds' grammar, one line per family where the kinds share a shape (the lean diet, 3 Nov): the kinds of a family
 * other than its carrier have no line of their own (the host leaves a kind with '' out), and the parser reads them as before.
 * `agenda` carries the five world-building threads, `hook` the hook and the quest, `time` itself.
 */
const text = id => blockText(TRACKER_PROMPT_BLOCKS, id);
const none = { enumerable: true, value: '' };
const line = id => ({ enumerable: true, get: () => text(id) });

// Each line is read when asked for (a getter), so a reader's own wording for the block is the one sent.
export const GRAMMAR = Object.freeze(Object.defineProperties({}, {
    agenda: line('story-director.kind.agenda'), event: none, clock: none, beat: none, secret: none,
    hook: line('story-director.kind.hook'), quest: none,
    time: line('story-director.kind.time'),
}));

// The grammar Story Director alone writes (no fight runner): a beat is a turn of the story only.
export const GRAMMAR_ALONE = Object.freeze(Object.defineProperties({}, {
    agenda: { enumerable: true, get: () => GRAMMAR.agenda.replace(', encounter (the foes, for a fight)', '') },
}));

/** A kind's grammar line for the module set: `fights: false` takes GRAMMAR_ALONE's where it has one. */
export const grammarOf = (kind, { fights = true } = {}) => (fights ? GRAMMAR[kind] : GRAMMAR_ALONE[kind] ?? GRAMMAR[kind]);
