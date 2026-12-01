// Story Director: the pacing and encounter cues for the note, read from the prompt blocks (../prompt-blocks.js).

import { blockText } from '../../../core/prompt-blocks/block-text.js';
import { WORLD_PROMPT_BLOCKS } from '../prompt-blocks.js';

const text = id => blockText(WORLD_PROMPT_BLOCKS, id);

/** How a schedule meets a scene, about 70 tokens. Without it a model handed "Due now: the warrant is filed" tends to stop the scene and stage it. */
export const pacing = () => text('story-director.world.pacing');

/** The same, when a capture call writes the changes and the model writes none (derived from the text above: it follows an edit that keeps the phrase). */
export const pacingNoChanges = () => pacing().replace(/ What cannot fit yet happens off-screen \(!\) or slips \(~ on: later\)\./, ' What cannot fit yet can happen off-screen or later.');

/** Added to the Pacing line only while a due or arriving record carries an encounter, about 35 tokens: the story stops at the first blow, another extension resolves the fight. */
export const encounterCue = () => text('story-director.world.encounter-cue');
