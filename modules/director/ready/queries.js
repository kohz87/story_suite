// What others may ask this part. Ids and counts, never a name or a text.

import { readReady } from './domain.js';
import { readyPeople } from './pick.js';
import { canTell, toldIn } from './read.js';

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
    const open = mine && (row.out === null || row.out === 'missed') && canTell(state, row.person) && !toldIn(state)(row.person, row.note);
    return { on: true, asked: open ? { person: row.person, note: row.note } : null };
}

/**
 * director.ready.status() → null while the switch is off, else counts alone: { met, ready, asked, told, held, missed }. `met`: the people met with pack secrets;
 * `ready`: how many of those here could be asked now, the waits aside; the others count the kept asks (at most 60). A secret the scan after a reply opened counts as told.
 */
function readyStatus(state, args = {}, tools = null) {
    if (tools?.settings?.()?.on !== true) return null;
    let met = [];
    try { met = tools.query('npc.secrets.open', { met: true }) ?? []; } catch { met = []; }
    const { now, rows } = readReady(state?.domains?.ready);
    const isOut = toldIn(state);
    const asks = rows.filter(row => !row.own);
    const scanned = row => isOut(row.person, row.note) && !rows.some(other => other.note === row.note && other.out === 'told') && asks.findLast(other => other.note === row.note) === row;
    const told = asks.filter(row => row.out === 'told' || scanned(row));
    const left = asks.filter(row => !told.includes(row));
    return {
        met: met.length, ready: readyPeople({ people: met, rows, turn: (now?.turn ?? 0) + 1 }).length, asked: asks.length, told: told.length,
        held: left.filter(row => String(row.out).startsWith('held:')).length, missed: left.filter(row => row.out === 'missed').length,
    };
}

export const queries = { [READY_NOW]: readyNow, 'director.ready.status': readyStatus };
