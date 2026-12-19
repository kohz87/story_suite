// The reader's own edits that a deleted reply took with it (owner, 14 Dec: a Bag refill was undone by deleting an old reply, and nothing said so): one stored on that
// reply goes with it, and one stored on a later reply that stood on what it had made is left off by the replay. The reader is told once, after the delete.

import { readRecord } from '../persist.js';

const listed = words => (words.length > 2 ? `${words.slice(0, 2).join(' ')} (and ${words.length - 2} more)` : words.join(' '));

/** `{ remember(), told() }`: `remember` keeps the reader's edits that stand now; `told` the sentence for those a delete undid since, or '' (asked after the rebuild). */
export function createLostEdits({ ctx, store }) {
    let standing = new Map();
    // Receipt id → { sid, off, summary } of each of the reader's edits (`data.edit`: a module's own writes have the cause `ui` too); the summary is '' for one the story is not told (a plan's may hold a spoiler).
    function read() {
        const off = new Set((store.problems?.() ?? []).flatMap(problem => problem?.receipts ?? []));
        const edits = new Map();
        const sids = new Set();
        for (const message of ctx?.chat ?? []) {
            const record = readRecord(message);
            if (!record) continue;
            sids.add(record.sid);
            for (const each of record.receipts ?? []) {
                if (each?.cause === 'ui' && each.data?.edit === true) edits.set(each.id, { sid: record.sid, off: off.has(each.id), summary: each.narrate === false ? '' : String(each.summary ?? '').trim() });
            }
        }
        return { edits, sids };
    }
    return {
        remember() {
            try { standing = new Map([...read().edits].filter(([, each]) => !each.off)); } catch { standing = new Map(); }
        },
        told() {
            let gone = [];
            try {
                const { edits, sids } = read();
                // (gone with its reply, or left off now; a receipt an old reply no longer keeps is neither)
                gone = [...standing].filter(([id, each]) => edits.get(id)?.off || !sids.has(each.sid)).map(([, each]) => each.summary);
            } catch { gone = []; }
            if (!gone.length) return '';
            const words = listed([...new Set(gone.filter(Boolean))]);
            const [changes, it] = gone.length === 1 ? ['a change', 'it'] : ['changes', 'them'];
            return `Deleting that also undid ${changes} you made yourself${words ? `: ${words}` : '.'} Make ${it} again if you still want ${it}.`;
        },
    };
}
