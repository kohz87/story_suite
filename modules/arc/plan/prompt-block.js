// The arc planner prompt as a prompt block (module story-director). Its macros ({{genre}} and the rest) are filled by the planner, not by the block.

import { DEFAULT_PLANNER_PROMPT } from './prompt.js';

export const ARC_PLANNER_BLOCK = Object.freeze({
    id: 'story-director.arc-planner', module: 'story-director', title: 'Arc planner prompt', kind: 'wording', text: DEFAULT_PLANNER_PROMPT,
    legacy: { module: 'story-director', field: 'arc.prompt' },
});
