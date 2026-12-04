// The reader's drafted condition, as a writer changes it: made unhurt and fresh when the state has none yet. Pure apart from the draft.

import { draftSkills } from './draft.js';
import { initialCondition } from './condition-state.js';

/** The stored condition in the skills draft (raw: read it through conditionOf). */
export function draftCondition(ctx) {
    const slice = draftSkills(ctx);
    slice.condition ??= initialCondition();
    return slice.condition;
}
