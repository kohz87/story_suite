// Story Director: the note's change instruction and NPC-plans-only rule, read from the prompt blocks (../prompt-blocks.js).

import { blockText } from '../../../core/prompt-blocks/block-text.js';
import { WORLD_PROMPT_BLOCKS } from '../prompt-blocks.js';

const text = id => blockText(WORLD_PROMPT_BLOCKS, id);

/** About 165 tokens. {{user}} stays a literal macro: SillyTavern substitutes it. */
export const changeInstruction = () => text('story-director.world.change-instruction');

/**
 * While NPC State is the source of truth for who an NPC is (Story Suite, area `npc`), about 20 tokens after the instruction
 * (and in the planner's and capture's request), so an agenda never restates a dossier the reader keeps there.
 */
export const npcPlansOnly = () => text('story-director.world.npc-plans');
