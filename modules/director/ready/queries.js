// What others may ask this part. Ids and counts, never a name or a text.

import { readReady } from './domain.js';
import { toldIn } from './read.js';

export const READY_NOW = 'director.ready.now';

/**
 * director.ready.now({ at?, preview? }) → null while the switch is off, else { on: true, asked: { person, note } | null }: the secret a reply is asked for and
 * has neither told nor held yet. `at`: the place of the reply being written (a swipe's is one before the chat's end); without it, the reply the state stands
 * for (a Continue, the scan after the reply). `preview`: the view of a prompt nobody sends, which has no request.
 */
function readyNow(state, args = {}, tools = null) {
    if (tools?.settings?.()?.on !== true) return null;
    const { now, rows } = readReady(state?.domains?.ready);
    const row = rows.find(item => item.id === now?.row);
    const mine = row && args?.preview !== true && (Number.isInteger(args?.at) ? now.at === args.at || now.at === args.at - 1 : Boolean(now.sid) && now.sid === tools?.reply?.sid);
    const open = mine && (row.out === null || row.out === 'missed') && !toldIn(state)(row.person, row.note);
    return { on: true, asked: open ? { person: row.person, note: row.note } : null };
}

export const queries = { [READY_NOW]: readyNow };
