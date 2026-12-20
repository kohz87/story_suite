// What others may ask this part. Ids and counts, never a name or a text.

import { readReady } from './domain.js';
import { readyPeople } from './pick.js';
import { openAsk, toldIn } from './read.js';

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
    const asks = rows.filter(row => !row.own && !row.event);
    const scanned = row => isOut(row.person, row.note) && !rows.some(other => other.note === row.note && other.out === 'told') && asks.findLast(other => other.note === row.note) === row;
    const told = asks.filter(row => row.out === 'told' || scanned(row));
    const left = asks.filter(row => !told.includes(row));
    return {
        met: met.length, ready: readyPeople({ people: met, rows, turn: (now?.turn ?? 0) + 1 }).length, asked: asks.length, told: told.length,
        held: left.filter(row => String(row.out).startsWith('held:')).length, missed: left.filter(row => row.out === 'missed').length,
    };
}

export const queries = { [READY_NOW]: readyNow, [ASKED]: asked, 'director.ready.status': readyStatus };
