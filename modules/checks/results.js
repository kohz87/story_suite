// Reads the results log: the rows of one reply in the order the checks were made (what the reply's Rolls fold shows), and the newest rows
// across replies (what Pulse and checks' Recent checks shows). Pure: the log is the checks state's `log`.

const rows = log => (log && typeof log === 'object' && !Array.isArray(log) ? Object.values(log) : []);

/** The rows a reply's evidence stands on, in order: → [row]. */
export function rowsFor(log, evidence) {
    return rows(log).filter(row => row?.evidence === evidence).sort((a, b) => a.seq - b.seq);
}

/** The newest `limit` rows (newest first) across every reply: → [row]. */
export function recentRows(log, limit = 20) {
    const count = Number.isSafeInteger(limit) ? Math.max(0, Math.min(limit, 60)) : 20;
    return rows(log).reverse().slice(0, count);
}
