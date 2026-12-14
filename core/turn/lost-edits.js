// The reader's own edits that a deleted reply took with it (owner, 14 Dec: a Bag refill was undone by deleting an old reply, and nothing said so): an edit stored
// on a later reply that stood on what the deleted one had made is left off by the replay. The reader is told once, after the delete.

import { readRecord } from '../persist.js';

const listed = words => (words.length > 2 ? `${words.slice(0, 2).join(' ')} (and ${words.length - 2} more)` : words.join(' '));

/** `{ remember(), told() }`: `remember` keeps which edits are left off now; `told` the sentence for those left off since, or '' (asked after the rebuild). */
export function createLostEdits({ ctx, store }) {
    let known = new Set();
    // Receipt id → the summary of each of the reader's edits the replay leaves off ('' for one the story is not told: a plan's summary may hold a spoiler).
    function off() {
        const out = new Map();
        for (const problem of store.problems?.() ?? []) {
            const receipts = readRecord(ctx?.chat?.[problem?.index])?.receipts;
            if (!Array.isArray(receipts) || !problem.receipts?.length) continue;
            for (const each of receipts) if (each?.cause === 'ui' && problem.receipts.includes(each.id)) out.set(each.id, each.narrate === false ? '' : String(each.summary ?? '').trim());
        }
        return out;
    }
    return {
        remember() { try { known = new Set(off().keys()); } catch { known = new Set(); } },
        told() {
            let gone = [];
            try { gone = [...off()].filter(([id]) => !known.has(id)).map(([, summary]) => summary); } catch { gone = []; }
            if (!gone.length) return '';
            const words = listed([...new Set(gone.filter(Boolean))]);
            return `Deleting that also undid ${gone.length === 1 ? 'an edit' : `${gone.length} edits`} you made later, because ${gone.length === 1 ? 'it' : 'they'} changed something it had added${words ? `: ${words}` : '.'} Make the change again if you still want it.`;
        },
    };
}
