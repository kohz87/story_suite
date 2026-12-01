// The companion's condition query for the UI (`people.condition({ id }) -> view`, the same view the reader's skills.condition gives), or null when
// NPC State has no such person. The caller adds other states and gear words itself. Pure: reads the state only.

import { conditionOf } from '../skills/condition-state.js';
import { conditionView } from '../skills/condition-view.js';

/** The query for a domain: `(state, { id }) -> view | null`. */
export function conditionOfNpc(domain) {
    return (state, args) => {
        const record = state?.domains?.[domain]?.npcs?.[args?.id];
        return record ? conditionView(conditionOf(record.condition)) : null;
    };
}
