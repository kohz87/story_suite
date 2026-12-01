// NPC State's four editable prompts as prompt blocks. Their defaults are the built-in rubrics; the legacy field is where the old settings kept the text.

import { DEFAULT_BEHAVIOR_CRITERIA, DEFAULT_IMPACT_CRITERIA, DEFAULT_MEMORY_CRITERIA, DEFAULT_RELATIONSHIP_CRITERIA } from './core/core-prompts-criteria.js';

const LEGACY_MODULE = 'npc-state-delta';

const block = (id, title, text, field) => ({ id, module: 'npc-state', title, kind: 'wording', text, legacy: { module: LEGACY_MODULE, field } });

export const PEOPLE_PROMPT_BLOCKS = Object.freeze([
    block('npc-state.feelings', 'How feelings are judged', DEFAULT_RELATIONSHIP_CRITERIA, 'relationshipCriteria'),
    block('npc-state.moments', 'How big a moment is', DEFAULT_IMPACT_CRITERIA, 'relationshipImpactCriteria'),
    block('npc-state.memories', 'What is worth remembering', DEFAULT_MEMORY_CRITERIA, 'memoryCriteria'),
    block('npc-state.behaviour', 'Feelings into behaviour', DEFAULT_BEHAVIOR_CRITERIA, 'behaviorCriteria'),
]);
