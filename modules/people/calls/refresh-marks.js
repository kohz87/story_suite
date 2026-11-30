/* NPC State automatic Refresh counts (role: refresh-marks). Each person's record keeps `refreshMarks`, stored with the people like any field, so a reload, a
   swipe and a rewind give back what the story stands on. Its clock is the people slice's `turn` (one per reply received). Rolling Refresh: `seen` (the turns of
   the last wait they were here), `since` (the first), `took` and `manual` (the last automatic and the reader's own Refresh). Later fill: `here` (replies counted),
   `last` (the last counted turn) and `asked` (fields asked for once). A /hide changes no count. No key may be a clock name the store drops (`at`, ...). */

import { emptyProfileFields } from './fill-later-scope.js';

const LOOKBACK_WAITS = 20;   // waits the picker reads back: a person unseen by a Refresh for 3 waits is overdue, the rest of the reach only orders them
const turnOf = state => Math.max(0, Math.round(Number(state?.turn) || 0));

// A person's marks as of `turn`: a turn from the future (a dossier brought from a longer chat) is not a mark of this story.
function marksOf(npc, turn) {
    const marks = { ...(npc?.refreshMarks || {}) };
    for (const key of ['since', 'took', 'manual', 'last']) if (!(Number.isInteger(marks[key]) && marks[key] <= turn)) delete marks[key];
    if (marks.last === undefined) delete marks.here;
    marks.seen = (Array.isArray(marks.seen) ? marks.seen : []).filter(at => Number.isInteger(at) && at <= turn);
    if (!marks.seen.length) delete marks.seen;
    return marks;
}

function write(npc, marks) {
    if (Object.keys(marks).length) npc.refreshMarks = marks;
    else delete npc.refreshMarks;
}

/** Sets the person's `kind` mark ('took' or 'manual') to `value` (this turn when left out; null takes it off). Returns the mark before (null: none), or
 *  undefined when there is no such person. */
export function markRefresh(state, id, kind, value = turnOf(state)) {
    const npc = (state?.npcs || []).find(item => item?.id === id);
    if (!npc) return undefined;
    const marks = marksOf(npc, turnOf(state));
    const before = marks[kind] ?? null;
    if (value) marks[kind] = value; else delete marks[kind];
    write(npc, marks);
    return before;
}

/** Counts one reply on the records, from what the reply's journal entry holds (`roll`): `seen` for the rolling Refresh (kept for `every` turns) and `here` for
 *  the later fill (only while an empty field has not been asked for). A replay hands the whole entry in, and its `took`, `manual` and `fill` marks follow. */
export function noteReply(state, roll, every = 0) {
    const turn = turnOf(state);
    if (!turn) return;
    const seen = new Set(every > 0 ? roll?.seen || [] : []);
    const here = new Set(roll?.here || []);
    for (const npc of state.npcs || []) {
        if (!npc?.id || !(seen.has(npc.id) || here.has(npc.id))) continue;
        const marks = marksOf(npc, turn);
        if (seen.has(npc.id)) {
            marks.seen = [...(marks.seen || []).filter(at => at > turn - every && at !== turn), turn];
            marks.since ??= turn;
        }
        if (here.has(npc.id) && marks.last !== turn && emptyProfileFields(npc).some(field => !marks.asked?.includes(field))) {
            marks.here = (marks.here || 0) + 1;
            marks.last = turn;
        }
        write(npc, marks);
    }
    for (const kind of ['took', 'manual']) for (const id of roll?.[kind] || []) markRefresh(state, id, kind);
    for (const [id, fields] of Object.entries(roll?.fill || {})) {
        const npc = (state.npcs || []).find(item => item?.id === id);
        if (npc) write(npc, { ...marksOf(npc, turn), asked: [...new Set([...(npc.refreshMarks?.asked || []), ...fields])] });
    }
}

/** The records' marks as the replies pickRolling reads (catchup-pick.js), oldest first, the newest being this turn: [{ seen, took, manual }]. */
export function rollHistory(state, every) {
    const turn = turnOf(state);
    const length = Math.min(turn, LOOKBACK_WAITS * every);
    const first = turn - length + 1;
    const history = Array.from({ length }, () => ({ seen: [], took: [], manual: [] }));
    const put = (at, field, id) => { if (at >= first && !history[at - first][field].includes(id)) history[at - first][field].push(id); };
    for (const npc of length ? state.npcs || [] : []) {
        if (!npc?.id || npc.archived) continue;
        const marks = marksOf(npc, turn);
        for (const at of marks.seen || []) put(at, 'seen', npc.id);
        if (marks.since !== undefined) put(Math.max(first, marks.since), 'seen', npc.id);
        for (const field of ['took', 'manual']) if (marks[field] !== undefined) put(marks[field], field, npc.id);
    }
    return history;
}
