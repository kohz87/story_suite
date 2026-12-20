// NPC State: the module's `hooks.redactCalls(text, field, state)` (Diagnostics › Model calls): the text with every hidden note not told yet hidden,
// and, in an answer, the value of each "secrets" field. Which notes: those of the open chat's dossiers that are not opened, and the pack's cast
// secrets (the Director's planner is sent those before the person is met), except what a dossier has opened. Read when asked, never kept.
import { hideNotes, hideSecretsFields } from './call-redact-text.js';
import { ownersOf } from '../meters/npc-meters-parts/owners.js';

const flat = text => text.replace(/\s+/gu, '');   // (the key a note is compared by: hideNotes ignores spaces too)
const texts = list => (Array.isArray(list) ? list : []).map(note => (typeof note?.text === 'string' ? note.text : '')).filter(Boolean);

/**
 * `{ notTold(state), redact(text, field, state) }`: `state` is the head's stored state, read as the world brief's closedSecrets does (the stored people domain,
 * not the enabled-gated list), so a note stays hidden with NPC State or its runtime off. `cast()` gives the packs' cast rows.
 */
export function createCallRedactor({ cast }) {
    // One logCall hides up to five texts one after the other: the list is read once and forgotten by the next microtask.
    let kept = null;
    let keptFor = null;
    // The texts not told yet: a stored dossier's notes the person has not opened, the cast's that no dossier has opened.
    function notTold(state) {
        if (kept && keptFor === state) return kept;
        const people = state?.domains?.people;
        const npcs = people?.npcs && typeof people.npcs === 'object' ? people.npcs : {};
        const bonds = people?.bonds?.npcs && typeof people.bonds.npcs === 'object' ? people.bonds.npcs : {};
        const owners = ownersOf(npcs);
        const out = new Map();
        const told = new Set();
        for (const id of Object.keys(npcs)) {
            const dossier = npcs[id];
            if (!dossier || typeof dossier !== 'object') continue;
            const key = owners.entryKey(bonds, { ...dossier, id });
            const unlocked = key ? bonds[key]?.unlocked : null;
            const opened = new Set(Array.isArray(unlocked) ? unlocked : []);
            for (const note of Array.isArray(dossier.secrets) ? dossier.secrets : []) {
                if (typeof note?.text !== 'string' || !note.text) continue;
                if (opened.has(note.id)) told.add(flat(note.text)); else out.set(flat(note.text), note.text);
            }
        }
        const rows = cast();
        for (const row of Array.isArray(rows) ? rows : []) for (const text of texts(row?.secrets)) out.set(flat(text), text);
        for (const key of told) out.delete(key);
        kept = [...out.values()];
        keptFor = state;
        queueMicrotask(() => { kept = null; keptFor = null; });
        return kept;
    }
    return {
        notTold,
        redact(text, field, state) {
            const plain = field === 'answer' ? hideSecretsFields(text) : text;
            return hideNotes(plain, notTold(state));
        },
    };
}
