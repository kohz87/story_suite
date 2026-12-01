// Choices and Inner chatter: the grammar line of each kind, built from its format head and its wording block. The values are the caps the code knows.

import { fillTokens } from '../../../core/prompt-blocks/fill.js';
import { CHOICE_CHARS, CHOICE_MAX } from './limits.js';
import { CHATTER_CHARS, chatterCap } from './chatter-limits.js';

/** The grammar line: the format head, a space, then the wording with its values filled, on one line (a kind has one line of grammar). */
export function composeGrammar(head, wording, values) {
    return `${head} ${fillTokens(wording, values).trim().replace(/\s*\n\s*/g, ' ')}`;
}

/** The values the choice wording takes. */
export const choiceValues = () => ({ max: CHOICE_MAX, chars: CHOICE_CHARS });

/** The values the chatter wording takes for a reader's cap (`cap` as the setting holds it; an unset or bad one is the default). */
export const chatterValues = cap => ({ max: chatterCap(cap), chars: CHATTER_CHARS });
