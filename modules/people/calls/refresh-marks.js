/* NPC State automatic Refresh counts (role: refresh-marks). Per person, kept with the people but off their records (refresh-marks-store.js), so a reload, a
   swipe and a rewind give back what the story stands on. Their clock is the people slice's `turn` (one per reply received). Rolling Refresh: `seen` (the turns
   of the last wait they were here), `since` (the first), `took` (the automatic Refreshes of the last wait, and the newest before it) and `manual` (the reader's
   own), `news` (the newest turn the story or its lines named them: catchup-news.js). Later fill: `here` (replies counted), `last` (the last counted turn) and `asked` (fields asked for once). A /hide changes no count. Each counted
   reply drops what can no longer be read (refresh-marks-trim.js). */

import { emptyProfileFields } from './fill-later-scope.js';
import { marksFor, writeMarks } from './refresh-marks-store.js';
import { LOOKBACK_WAITS, trimmedMarks } from './refresh-marks-trim.js';

const turnOf = state => Math.max(0, Math.round(Number(state?.turn) || 0));
const has = (state, id) => (state?.npcs || []).some(item => item?.id === id);

// The takes with `turn` added: those of the last `every` turns, as `seen` keeps, and the newest before them (the person's wait is measured from their last take).
function takes(list, turn, every) {
    const all = [...new Set([...(list || []), turn])].sort((a, b) => a - b);
    const from = all.at(-1) - every;
    return [...all.filter(at => at <= from).slice(-1), ...all.filter(at => at > from)];
}

/** Marks an automatic Refresh ('took') or the reader's own ('manual') at `turn` (the state's when left out). `every`: the wait, for the takes kept.
 *  False when there is no such person. */
export function markRefresh(state, id, kind, { turn = turnOf(state), every = 0 } = {}) {
    if (!has(state, id)) return false;
    if (!turn) return true;
    const marks = marksFor(state, id);
    writeMarks(state, id, { ...marks, [kind]: kind === 'took' ? takes(marks.took, turn, every) : turn });
    return true;
}

/** Takes back what one Refresh marked and no more: the take at `turn`, and the `fields` it was marked as asking for. */
export function returnRefresh(state, id, { turn = null, fields = [] } = {}) {
    const marks = marksFor(state, id);
    writeMarks(state, id, { ...marks, took: (marks.took || []).filter(at => at !== turn), asked: (marks.asked || []).filter(field => !(fields || []).includes(field)) });
}

/** Counts one reply, from what the reply's journal entry holds (`roll`): `seen` for the rolling Refresh (kept for `every` turns) and `here` for
 *  the later fill (only while an empty field has not been asked for). A replay hands the whole entry in, and its `took`, `manual` and `fill` marks follow. */
export function noteReply(state, roll, every = 0) {
    const turn = turnOf(state);
    if (!turn) return;
    const seen = new Set(every > 0 ? roll?.seen || [] : []);
    const here = new Set(roll?.here || []);
    const news = new Set(roll?.news || []);
    for (const npc of state.npcs || []) {
        if (!npc?.id || !(seen.has(npc.id) || here.has(npc.id) || news.has(npc.id))) continue;
        const marks = marksFor(state, npc.id);
        if (news.has(npc.id)) marks.news = turn;
        if (seen.has(npc.id)) {
            marks.seen = [...(marks.seen || []).filter(at => at > turn - every && at !== turn), turn];
            marks.since ??= turn;
        }
        if (here.has(npc.id) && marks.last !== turn && emptyProfileFields(npc).some(field => !marks.asked?.includes(field))) {
            marks.here = (marks.here || 0) + 1;
            marks.last = turn;
        }
        writeMarks(state, npc.id, marks);
    }
    for (const kind of ['took', 'manual']) for (const id of roll?.[kind] || []) markRefresh(state, id, kind, { every });
    for (const [id, fields] of Object.entries(roll?.fill || {})) {
        if (!has(state, id)) continue;
        const marks = marksFor(state, id);
        writeMarks(state, id, { ...marks, asked: [...new Set([...(marks.asked || []), ...fields])] });
    }
    if (state.refreshMarks) state.refreshMarks = trimmedMarks(state, every);
}

/** The marks as the replies pickRolling reads (catchup-pick.js), oldest first, the newest being this turn: [{ seen, took, manual, news }]. */
export function rollHistory(state, every) {
    const turn = turnOf(state);
    const length = Math.min(turn, LOOKBACK_WAITS * every);
    const first = turn - length + 1;
    const history = Array.from({ length }, () => ({ seen: [], took: [], manual: [], news: [] }));
    const put = (at, field, id) => { if (at >= first && !history[at - first][field].includes(id)) history[at - first][field].push(id); };
    for (const npc of length ? state.npcs || [] : []) {
        if (!npc?.id || npc.archived) continue;
        const marks = marksFor(state, npc.id);
        for (const at of marks.seen || []) put(at, 'seen', npc.id);
        if (marks.since !== undefined) put(Math.max(first, marks.since), 'seen', npc.id);
        for (const at of marks.took || []) put(at, 'took', npc.id);
        if (marks.manual !== undefined) put(marks.manual, 'manual', npc.id);
        if (marks.news !== undefined) put(marks.news, 'news', npc.id);
    }
    return history;
}
