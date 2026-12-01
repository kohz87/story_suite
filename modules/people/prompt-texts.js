// The four NPC State prompt texts as they are sent now: the prompt blocks' (the reader's override or the built-in text), else the stored settings'.

import { promptText } from '../../core/prompt-blocks/bound.js';

/** → { relationshipCriteria, impactCriteria, memoryCriteria, behaviorCriteria } for `settings` (NPC State's stored settings, the fallback). */
export function peoplePrompts(settings) {
    return {
        relationshipCriteria: promptText('npc-state.feelings', settings?.relationshipCriteria),
        impactCriteria: promptText('npc-state.moments', settings?.relationshipImpactCriteria),
        memoryCriteria: promptText('npc-state.memories', settings?.memoryCriteria),
        behaviorCriteria: promptText('npc-state.behaviour', settings?.behaviorCriteria),
    };
}
