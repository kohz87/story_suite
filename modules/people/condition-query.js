// The companion's condition query for the UI (`people.condition({ id, other?, gear? }) -> view`, the same view the reader's skills.condition gives),
// or null when NPC State has no such person. The caller adds other states and gear words itself. Pure: reads the state only.

import { conditionView } from '../skills/condition-view.js';
import { readPersonCondition } from './condition-people.js';

/** The query for a domain: `(state, { id, other?, gear? }) -> view | null`. */
export function conditionOfNpc(domain) {
    return (state, args) => {
        const slice = state?.domains?.[domain];
        if (!slice?.npcs?.[args?.id]) return null;
        return conditionView(readPersonCondition(slice, args.id), { other: args.other, gear: args.gear });
    };
}
