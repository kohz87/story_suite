/* NPC State automatic Refresh counts, what is worth keeping (role: refresh-marks-trim): the map cut to what the picker (catchup-pick.js) and the later fill
   (fill-later.js) can still read, so the stored string does not grow with everyone ever counted. Gone, archived and dead people are left out; `here` and
   `last` go once no empty field is left to ask for; with the wait known (`every`), turns too old to be read go too. Pure: a new map, the old one untouched. */

import { isTerminalNpcDeath } from '../core/terminal-lifecycle.js';
import { emptyProfileFields } from './fill-later-scope.js';

export const LOOKBACK_WAITS = 20;   // waits the picker reads back: a person unseen by a Refresh for 3 waits is overdue, the rest of the reach only orders them
const isMap = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

// `seen`: the last wait, and the newest turn before it, which says the person was still here within the lookback. `since` goes with the last of these marks.
function cutOld(marks, turn, every) {
    const readable = at => at > turn - LOOKBACK_WAITS * every;
    const seen = (marks.seen || []).filter(readable);
    marks.seen = [...seen.filter(at => at <= turn - every).slice(-1), ...seen.filter(at => at > turn - every)];
    marks.took = (marks.took || []).filter(readable);
    if (!readable(marks.manual)) delete marks.manual;
    if (!readable(marks.since) && !marks.seen.length && !marks.took.length && marks.manual === undefined) delete marks.since;
}

/** The state's marks map without what can no longer be read (`every` 0 or left out: no turn is judged old). No map: what the state holds. */
export function trimmedMarks(state, every = 0) {
    if (!isMap(state?.refreshMarks)) return state?.refreshMarks;
    const turn = Math.max(0, Math.round(Number(state.turn) || 0));
    const people = new Map((state.npcs || []).map(npc => [npc?.id, npc]));
    const rows = [];
    for (const [id, kept] of Object.entries(state.refreshMarks)) {
        const npc = people.get(id);
        if (!npc || npc.archived || isTerminalNpcDeath(npc) || !isMap(kept)) continue;
        const marks = { ...kept };
        if (every > 0) cutOld(marks, turn, every);
        if (emptyProfileFields(npc).every(field => marks.asked?.includes(field))) {
            delete marks.here;
            delete marks.last;
        }
        const left = Object.entries(marks).filter(([, value]) => !Array.isArray(value) || value.length);
        if (left.length) rows.push([id, Object.fromEntries(left)]);
    }
    return Object.fromEntries(rows);
}
