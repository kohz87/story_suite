// The counts Diagnostics shows of this part: numbers alone, never a name, a text or an id. Each null while its switch is off.

import { readReady } from './domain.js';
import { newsOffers } from './news-read.js';
import { readyPeople } from './pick.js';
import { toldIn } from './read.js';
import { anySign } from './signs.js';
import { cluesShow } from '../notebook/clues.js';
import { readNotebook } from '../notebook/domain.js';
import { madeOf, secretsOf } from '../notebook/read.js';
import { heldOut, passedOver } from './told.js';

const held = rows => rows.filter(heldOut).length;
// (the newest reply's open row is not yet a miss: its answer may still come)
const missed = (rows, now) => rows.filter(row => row.out === 'missed' || (passedOver(row) && row.turn < (now?.turn ?? 0))).length;

/**
 * director.ready.status() → null while Let people tell their secrets is off, else { met, ready, asked, told, held, missed, signs? }. `met`: the people met with
 * pack secrets, and those the story made one up for; `ready`: how many of those here could be asked now, the waits aside; the others count the kept asks (at most 60). A secret the scan after a
 * reply opened counts as told. `signs`: the small signs and clues shown, there only when a pack in use has signs.
 */
export function readyStatus(state, args = {}, tools = null) {
    if (tools?.settings?.()?.on !== true) return null;
    let met = [];
    try { met = tools.query('npc.secrets.open', { met: true }) ?? []; } catch { met = []; }
    const { now, rows, signs } = readReady(state?.domains?.ready);
    const made = new Set(madeOf(state).map(row => row.person));
    const isOut = toldIn(state);
    const asks = rows.filter(row => !row.own && !row.event);
    const scanned = row => isOut(row.person, row.note) && !rows.some(other => other.note === row.note && other.out === 'told') && asks.findLast(other => other.note === row.note) === row;
    const told = asks.filter(row => row.out === 'told' || scanned(row));
    const left = asks.filter(row => !told.includes(row));
    return {
        met: met.length + made.size, ready: readyPeople({ people: secretsOf(state, (name, query) => tools.query(name, query), { clues: cluesShow(tools, state), live: tools.settings().live }), rows, turn: (now?.turn ?? 0) + 1 }).length, asked: asks.length, told: told.length, held: held(left), missed: missed(left, now),
        // (a clue shown counts as a sign: a pack secret's sign is its first clue now)
        ...(anySign((name, query) => tools.query(name, query)) ? { signs: Object.keys(signs).length + Object.keys(readNotebook(state?.domains?.notebook).clues).length } : {}),
    };
}

/** director.ready.newsStatus() → null while Let world news reach you is off, else { waiting, asked, told, held, missed, dropped }: the events heard here that could still be asked for, the kept asks, and the events given up. */
export function newsStatus(state, args = {}, tools = null) {
    if (tools?.settings?.()?.news !== true) return null;
    const { now, rows, news } = readReady(state?.domains?.ready);
    const asks = rows.filter(row => row.event);
    return {
        waiting: newsOffers({ state, query: (name, query) => tools.query(name, query) }, news).length, asked: asks.length, told: asks.filter(row => row.out === 'told').length,
        held: held(asks), missed: missed(asks, now), dropped: Object.values(news).filter(mark => mark?.s === 'dropped').length,
    };
}
