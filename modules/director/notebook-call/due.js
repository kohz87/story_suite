// The made-up secret call: which reply may start one, and which of the people `director.notebook.due` lists is called for. Pure; the guards are the hook's.

const TYPES = new Set(['normal', 'swipe', 'regenerate']);
export const REST_REPLIES = 10;   // (a person whose call failed waits this many replies; the second failure ends it for the session)

/** Whether `reply` (the host's afterReply record) may start a call: a normal reply, a swipe or a regenerate, not the greeting, with its block, and a record to store on. */
export function replyEligible(reply) {
    const type = String(reply?.type ?? 'normal').trim().toLowerCase() || 'normal';
    return TYPES.has(type) && Number.isInteger(reply?.index) && reply.index >= 1 && reply.missing !== true && typeof reply.sid === 'string' && reply.sid !== '';
}

/** The first of `rows` ({ person, name }) not already called for at `index` and not resting: `guards` = { done: Set of "index|person", fails: Map person → { count, until } }, `tick` the replies seen. */
export function pickPerson(rows, { index, done, fails, tick }) {
    for (const row of Array.isArray(rows) ? rows : []) {
        if (typeof row?.person !== 'string' || !row.person || typeof row.name !== 'string' || !row.name) continue;
        const failed = fails.get(row.person);
        if (done.has(`${index}|${row.person}`) || (failed && (failed.count >= 2 || tick < failed.until))) continue;
        return row;
    }
    return null;
}
