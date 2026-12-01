// Story Director v2, chronicle note: static prompt text, grammar lines, and tail token budget.

import { blockText } from '../../../../core/prompt-blocks/block-text.js';
import { WORLD_PROMPT_BLOCKS } from '../../prompt-blocks.js';

export const TAIL_BUDGET = 120;

const text = id => blockText(WORLD_PROMPT_BLOCKS, id);
const line = id => ({ enumerable: true, get: () => text(id) });

/**
 * Each kind has its own always-taught grammar so the first event or faction can be recorded and
 * the safety net can select either. The World paragraphs are taught only once the story keeps one.
 * Each line is read when asked for (a getter), so a reader's own wording for the block is the one sent.
 */
export const GRAMMAR = Object.freeze(Object.defineProperties({}, { world: line('story-director.kind.world'), faction: line('story-director.kind.faction') }));

/** The chronicle's part of the static prompt (only while the story keeps world events or factions): no names, counts, times or dice. */
export const chronicleStatic = () => [text('story-director.chronicle.world-lines'), text('story-director.chronicle.events-under')].join('\n');
