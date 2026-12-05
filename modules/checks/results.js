// Reads the results log: the rows of one reply in the order the checks were made (what the reply's Rolls fold shows), and the newest rows
// across replies (what Pulse and checks' Recent checks shows). Pure: the log is the checks state's `log`.

const rows = log => (log && typeof log === 'object' && !Array.isArray(log) ? Object.values(log) : []);

/** The rows a reply's evidence stands on, in order: → [row]. */
export function rowsFor(log, evidence) {
    return rows(log).filter(row => row?.evidence === evidence).sort((a, b) => a.seq - b.seq);
}

// Rows one command made together (a pre-rolled list) are stored by id, not in order: each run of one reply's rows is put in its order.
function inOrder(list) {
    const out = [];
    for (let at = 0, end = 0; at < list.length; at = end) {
        while (end < list.length && list[end]?.evidence === list[at]?.evidence) end += 1;
        out.push(...list.slice(at, end).sort((a, b) => a.seq - b.seq));
    }
    return out;
}

/** The newest `limit` rows (newest first) across every reply: → [row]. */
export function recentRows(log, limit = 20) {
    const count = Number.isSafeInteger(limit) ? Math.max(0, Math.min(limit, 60)) : 20;
    return inOrder(rows(log)).reverse().slice(0, count);
}
