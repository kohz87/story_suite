// Story Suite v2: an edit that changes a reply's change block is read again at once (F1; docs/dev/edit-reread.md). Two steps,
// both injected so this file imports no turn state:
// - `wanted(index, before)`: the verdict. It is taken at MESSAGE_EDITED, before any other listener runs (events.js makeFirst),
//   against the text the message had (`before`, from edit-prose.js's snapshot). True only for a whole carrier message holding a
//   record, not in a sealed part of the chat (sealedNotice speaks for those), whose change block changed (edit-block.js).
// - `run(index)`: one Re-read of that reply, after the Re-reads queued before it. It resolves to the Re-read's result or null and
//   never rejects. A refusal is said through `notify`, so the reader learns the edit did not reach the story; a sealed refusal is
//   not said again (sealedNotice already did).

import { readRecord } from '../persist.js';
import { blockEdited } from './edit-block.js';

/**
 * createEditReread({ ctx, isCarrier, store, reread, notify, recordOf = readRecord }) → { wanted(index, before) → boolean, run(index) → Promise<result | null> }.
 * `reread(index)` is the turn's Re-read (the one the Re-read button reaches, without its sealed check: `wanted` skips sealed replies).
 */
export function createEditReread({ ctx, isCarrier, store, reread, notify = () => {}, recordOf = readRecord }) {
    let queue = Promise.resolve();

    function sealed(index) {
        let history = null;
        try { history = store?.history?.(); } catch { return false; }
        return Boolean(history && history.status !== 'none' && index < history.from);
    }

    function wanted(index, before) {
        const chat = ctx?.chat;
        if (!Array.isArray(chat) || !Number.isInteger(index) || index < 0 || index >= chat.length) return false;
        const message = chat[index];
        if (!message || typeof message !== 'object' || !isCarrier(message) || !recordOf(message)) return false;
        if (sealed(index)) return false;
        return blockEdited(before, message.mes);
    }

    function run(index) {
        const next = queue.then(async () => {
            try {
                const result = await reread(index);
                if (result?.ok === false && result.code !== 'SEALED') notify(result.message);
                return result ?? null;
            } catch (error) {
                notify(`${error?.message ?? error}`);
                return null;
            }
        });
        queue = next.then(() => {}, () => {});
        return next;
    }

    return { wanted, run };
}
