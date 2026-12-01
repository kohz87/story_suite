// Choices and Inner chatter: the two display kinds as Story Block declares them, with their feature ids and grammar lines.

import { CORE_FEATURE } from '../../../core/features.js';
import { CHATTER_MAX, CHOICE_MAX } from './limits.js';
import { readChatter, readChoice } from './readers.js';
import { chatterGrammar, choiceGrammar } from './grammar-lines.js';

export const CHOICES_FEATURE = CORE_FEATURE.choices;
export const CHATTER_FEATURE = CORE_FEATURE.chatter;

// Their kinds as Story Block declares them (src/v2/domains/index.js CORE_KINDS): one grammar line each,
// shown only while the feature is on. No names, counts or dice: the static part stays byte-identical.
export const EXTRA_KINDS = Object.freeze({
    choice: Object.freeze({
        grammar: choiceGrammar(),
        feature: CHOICES_FEATURE,
        display: Object.freeze({ perReply: CHOICE_MAX, noun: 'choices', read: readChoice }),
    }),
    chatter: Object.freeze({
        grammar: chatterGrammar(CHATTER_MAX),
        feature: CHATTER_FEATURE,
        display: Object.freeze({ perReply: CHATTER_MAX, noun: 'chatter lines', read: readChatter }),
    }),
});
