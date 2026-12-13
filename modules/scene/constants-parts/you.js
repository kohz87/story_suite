// {{user}}'s look (`~ you`): its character cap, feature name and the parts a look has (position is optional: kneeling, riding, in bed). Pure.

import { CORE_FEATURE } from '../../../core/features.js';

/** What {{user}} wears and their condition (`~ you`): each at most this many code points (cut, an ellipsis in the last place). */
export const YOU_CHARS = 120;
export const YOU_FEATURE = CORE_FEATURE.you;
// `always`: a lasting note on {{user}} the story can never write, change or clear; the greeting's start (start-you.js) or the reader gives it.
export const YOU_PARTS = Object.freeze(['rank', 'wearing', 'condition', 'outfit', 'look', 'position', 'body', 'always']);
/** The lasting body description (`body:`, rule mark `youBody`) is longer than the other parts: at most this many code points. */
export const YOU_BODY_CHARS = 300;
