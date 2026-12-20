// NPC State: the module's `hooks.redactCalls(text, field)` (Diagnostics › Model calls): the text with every hidden note not told yet hidden,
// and, in an answer, the value of each "secrets" field. Which notes: those of the open chat's dossiers that are not opened, and the pack's cast
// secrets (the Director's planner is sent those before the person is met), except what a dossier has opened. Read when asked, never kept.
import { hideNotes, hideSecretsFields } from './call-redact-text.js';

const flat = text => text.replace(/\s+/gu, '');   // (the key a note is compared by: hideNotes ignores spaces too)
const texts = list => (Array.isArray(list) ? list : []).map(note => (typeof note?.text === 'string' ? note.text : '')).filter(Boolean);

/** `{ notTold(), redact(text, field) }` over the adapter's readers: npcList, runtime, sliceEntries, entryFor, ownersNow and `cast()` (the packs' cast rows). */
export function createCallRedactor({ npcList, runtime, sliceEntries, entryFor, ownersNow, cast }) {
    // One logCall hides up to five texts one after the other: the list is read once and forgotten by the next microtask.
    let kept = null;
    // The texts not told yet: a dossier's notes the person has not opened, the cast's that no dossier has opened.
    function notTold() {
        if (kept) return kept;
        const out = new Map();
        const told = new Set();
        const entries = sliceEntries();
        const owners = ownersNow();
        for (const listed of npcList()) {
            const npc = typeof listed?.id === 'string' ? runtime()?.getNpc?.(listed.id) : null;
            if (!npc) continue;
            const unlocked = entryFor(entries, npc, owners)?.unlocked;
            const opened = new Set(Array.isArray(unlocked) ? unlocked : []);
            for (const note of Array.isArray(npc.secrets) ? npc.secrets : []) {
                if (typeof note?.text !== 'string' || !note.text) continue;
                if (opened.has(note.id)) told.add(flat(note.text)); else out.set(flat(note.text), note.text);
            }
        }
        const rows = cast();
        for (const row of Array.isArray(rows) ? rows : []) for (const text of texts(row?.secrets)) out.set(flat(text), text);
        for (const key of told) out.delete(key);
        kept = [...out.values()];
        queueMicrotask(() => { kept = null; });
        return kept;
    }
    return {
        notTold,
        redact(text, field) {
            const plain = field === 'answer' ? hideSecretsFields(text) : text;
            return hideNotes(plain, notTold());
        },
    };
}
