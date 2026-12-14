// The running arc as plan text, for the Story page's Edit (owner, 14 Dec: Edit opened empty): the ARC line, then each thread of it still to come, one line each in the
// form the planner writes. `director.arc.text`.

import { KEY_POINTS, DESC_POINTS, PARTS, PART_POINTS, part } from '../plan/shared.js';
import { planText } from '../plan.js';
import { currentArc, threadsWithArc } from './query.js';

const KINDS = ['beat', 'agenda', 'hook', 'clock', 'secret'];

/** `director.arc.text` → `{ arc, text }` of the running arc, or null when none runs. Beats played and threads closed are left out. */
export function arcTextQuery(state) {
    const current = currentArc(state?.domains?.arc);
    if (!current?.active) return null;
    const items = threadsWithArc(state?.domains?.director, state)
        .filter(thread => thread.arc === current.id && thread.status === 'active' && !thread.fired && KINDS.includes(thread.kind))
        .map(thread => ({
            kind: thread.kind, key: part(thread.key, KEY_POINTS), desc: part(thread.summary, DESC_POINTS),
            parts: Object.fromEntries(PARTS[thread.kind].map(name => [name, part(thread.fields[name], PART_POINTS)]).filter(([, value]) => value)),
        }));
    return { arc: current.id, text: planText({ arc: { key: part(current.key, KEY_POINTS), desc: part(current.desc, DESC_POINTS) }, items }) };
}
