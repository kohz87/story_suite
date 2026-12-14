/* NPC State automatic Refresh counts, where they are kept (role: refresh-marks-store). Not on the person records: one map on the chat state, `refreshMarks`
   ({ [id]: marks }), stored as one JSON string under its own key of the people slice and replaced whole. A build that does not know the key loads the chat
   and drops it on its next people write. (null: the story has stored none. A map that was stored stays, empty or not: the key is never removed.) Pure. */

const FIELDS = ['seen', 'since', 'here', 'last', 'took', 'manual', 'news', 'asked'];   // (a fixed order: equal marks give an equal string)
const isMap = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** A person's marks as of the state's turn, as a copy: a turn from the future (a longer chat's) is not a mark of this story. {} when there are none. */
export function marksFor(state, id) {
    const turn = Math.max(0, Math.round(Number(state?.turn) || 0));
    const kept = isMap(state?.refreshMarks) && Object.hasOwn(state.refreshMarks, id) ? state.refreshMarks[id] : null;
    const marks = { ...(isMap(kept) ? kept : {}) };
    const past = at => Number.isInteger(at) && at <= turn;
    for (const key of ['since', 'manual', 'last']) if (!past(marks[key])) delete marks[key];
    if (Number.isInteger(marks.news) && marks.news > turn) marks.news = turn;   // (a news turn from the future is read as news now: the safe side, the person stays eligible)
    else if (!past(marks.news)) delete marks.news;
    if (marks.last === undefined) delete marks.here;
    for (const key of ['seen', 'took']) {
        marks[key] = (Array.isArray(marks[key]) ? marks[key] : []).filter(past);
        if (!marks[key].length) delete marks[key];
    }
    marks.asked = Array.isArray(marks.asked) ? [...marks.asked] : [];
    if (!marks.asked.length) delete marks.asked;
    return marks;
}

/** Replaces a person's marks (none left: their entry goes). The map is replaced, never changed in place, so a shallow copy of the state keeps its own. */
export function writeMarks(state, id, marks) {
    const kept = Object.fromEntries(Object.entries(marks).filter(([, value]) => !Array.isArray(value) || value.length));
    const map = { ...(isMap(state.refreshMarks) ? state.refreshMarks : {}) };
    if (Object.keys(kept).length) map[id] = kept;
    else if (!Object.hasOwn(map, id)) return;
    else delete map[id];
    state.refreshMarks = map;
}

/** The stored string for the people in `ids`, or undefined when the story has stored no marks. */
export function marksText(map, ids) {
    if (!isMap(map)) return undefined;
    const ordered = marks => Object.fromEntries(FIELDS.filter(key => marks?.[key] !== undefined).map(key => [key, marks[key]]));
    return JSON.stringify(Object.fromEntries([...ids].sort().filter(id => Object.hasOwn(map, id)).map(id => [id, ordered(map[id])])));
}

/** The map a stored string holds; null when there is none or it cannot be read. */
export function marksFromText(text) {
    if (typeof text !== 'string') return null;
    try {
        const map = JSON.parse(text);
        return isMap(map) ? map : null;
    } catch { return null; }
}
