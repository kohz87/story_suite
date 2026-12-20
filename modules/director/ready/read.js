// What this part reads of NPC State's stored people: a pack secret's text (for the request alone; never stored here) and whether one is out.

import { isTerminalNpcDeath } from '../../people/core/terminal-lifecycle.js';
import { ownersOf } from '../../people/meters/npc-meters-parts/owners.js';
import { normalizeSecrets } from '../../people/meters/npc-meters-secrets-parts/notes.js';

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
