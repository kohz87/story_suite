// What others may ask this part. Ids and counts, never a name or a text.

import { openAsk } from './read.js';
import { newsStatus, readyStatus } from './status.js';

const READY_NOW = 'director.ready.now';
export const ASKED = 'director.ready.asked';

const what = row => (row.event ? { event: row.event } : { person: row.person, note: row.note });

/** director.ready.asked() → what the reply the state stands for is still asked for, whatever the switches say: { person, note } | { event } | null (the part's own Continue). */
const asked = (state, args = {}, tools = null) => { const row = openAsk(state, { sid: tools?.reply?.sid }); return row ? what(row) : null; };

/**
 * director.ready.now({ at?, preview? }) → null while Let people tell their secrets is off, else { on: true, asked: { person, note } | { event } | null }: the
 * secret (or the world news) a reply is asked for and has neither told nor held yet. `at`: the place of the reply being written (a swipe's is one before the chat's end); without it, the reply the state stands
 * for (a Continue, the scan after the reply). `preview`: the view of a prompt nobody sends, which has no request.
 */
function readyNow(state, args = {}, tools = null) {
    if (tools?.settings?.()?.on !== true) return null;
    const row = args?.preview === true ? null : openAsk(state, { at: args?.at, sid: tools?.reply?.sid });
    return { on: true, asked: row ? what(row) : null };
}

export const queries = { [READY_NOW]: readyNow, [ASKED]: asked, 'director.ready.status': readyStatus, 'director.ready.newsStatus': newsStatus };
