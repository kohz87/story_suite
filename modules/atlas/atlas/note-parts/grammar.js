// Atlas prompt grammar, static text, and tail token budgets.

import { blockText } from '../../../../core/prompt-blocks/block-text.js';
import { ATLAS_PROMPT_BLOCKS } from '../prompt-blocks.js';

export const TAIL_BUDGET = 80;
/** The trip's own room (feature `story-director.trip`): "On the road: …" with a few stages to come, and the reached-a-place cue. */
export const TRIP_TAIL_BUDGET = 90;
const line = id => ({ enumerable: true, get: () => blockText(ATLAS_PROMPT_BLOCKS, id) });

/**
 * The atlas kinds' grammar: the route line carries the landmark's (one line for the family; the landmark has none of its own),
 * and both are taught only while the story has a route or a landmark (the lean diet, 3 Nov). The trip line only while a route is known.
 * Each line is read when asked for (a getter), so a reader's own wording for the block is the one sent.
 */
export const GRAMMAR = Object.freeze(Object.defineProperties({}, { route: line('story-director.kind.route'), landmark: { enumerable: true, value: '' }, trip: line('story-director.kind.trip') }));

/** The atlas's part of the static prompt: none beyond its kinds' grammar. */
export const STATIC_TEXT = '';
