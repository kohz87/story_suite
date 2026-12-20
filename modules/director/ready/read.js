// What this part reads of the state: a pack secret's text (for the request alone; never stored here), whether one is out, and what a reply is still asked for.

import { isTerminalNpcDeath } from '../../people/core/terminal-lifecycle.js';
import { ownersOf } from '../../people/meters/npc-meters-parts/owners.js';
import { normalizeSecrets } from '../../people/meters/npc-meters-secrets-parts/notes.js';
import { readReady } from './domain.js';

/** The text of one pack secret of a person, '' when it is not there. */
export function secretText(state, person, note) {
    return normalizeSecrets(state?.domains?.people?.npcs?.[person]?.secrets).find(item => item.id === note && item.gate)?.text ?? '';
}

/** Whether the person can still tell something: their dossier is there, living and not archived. */
export function canTell(state, person) {
    const npc = state?.domains?.people?.npcs?.[person];
    return Boolean(npc) && npc.archived !== true && !isTerminalNpcDeath(npc);
}

/** `(person, note) => bool`: whether the secret is out now, however it came out (a line, the scan after the reply, the reader's hand). */
export function toldIn(state) {
    const people = state?.domains?.people;
    const bonds = people?.bonds?.npcs ?? {};
    let owners = null;
    return (person, note) => {
        const dossier = people?.npcs?.[person];
        if (!dossier) return false;
        owners ??= ownersOf(people.npcs);
        const entry = bonds[owners.entryKey(bonds, { ...dossier, id: person })];
        return Array.isArray(entry?.unlocked) && entry.unlocked.includes(note);
    };
}

/**
 * What a reply is asked for and has neither told nor held yet: its row, or null. `at`: the place of the reply being written (a swipe's is one before the
 * chat's end); without it, the reply the state stands for, by its record id `sid`.
 */
export function openAsk(state, { at = null, sid = null } = {}) {
    const { now, rows, news } = readReady(state?.domains?.ready);
    const row = rows.find(item => item.id === now?.row);
    const mine = row && (Number.isInteger(at) ? now.at === at || now.at === at - 1 : Boolean(now.sid) && now.sid === sid);
    if (!mine || !(row.out === null || row.out === 'missed')) return null;
    return (row.event ? news[row.event]?.s === 'told' : !canTell(state, row.person) || toldIn(state)(row.person, row.note)) ? null : row;
}
