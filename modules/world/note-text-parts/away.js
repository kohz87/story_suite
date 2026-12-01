// Story Director: the While-away recap cues for the note, read from the prompt blocks (../prompt-blocks.js).

import { blockText } from '../../../core/prompt-blocks/block-text.js';
import { WORLD_PROMPT_BLOCKS } from '../prompt-blocks.js';

const text = id => blockText(WORLD_PROMPT_BLOCKS, id);

/** After the While away list, about 20 tokens: what came due in a skipped stretch of time already happened, so the story tells its outcome. */
export const awayCue = () => text('story-director.world.away-cue');
// Added only where the model writes change lines: about 10 tokens, 10 more with an arrival and 20 more with a passed deadline.
export const awayRecord = () => text('story-director.world.away-record');
export const awayArrival = () => text('story-director.world.away-arrival');
export const awayDeadline = () => text('story-director.world.away-deadline');
