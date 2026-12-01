// The `? choice` and `~ chatter` grammar lines as sent now: each kind's format head and its wording block (the reader's own text when they wrote one).

import { promptText } from '../../../core/prompt-blocks/bound.js';
import { CHATTER_MAX } from './limits.js';
import { CHATTER_BLOCKS, CHOICE_BLOCKS } from './prompt-blocks.js';
import { choiceValues, chatterValues, composeGrammar } from './prompt-grammar.js';

const lineOf = ([format, wording], values) => composeGrammar(format.text, promptText(wording.id, wording.text, values), values);

/** The `~ chatter` grammar line for a cap of `cap` lines a reply. */
export function chatterGrammar(cap = CHATTER_MAX) {
    return lineOf(CHATTER_BLOCKS, chatterValues(cap));
}

/** The `? choice` grammar line. */
export function choiceGrammar() {
    return lineOf(CHOICE_BLOCKS, choiceValues());
}
