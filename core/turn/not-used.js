// The not-used receipt: a change line the story wrote that nothing used, with the plain reason. It is a row of the reply's Problems list
// (the one per-reply store every module writes to, session.js problem(), kept with the chat), told by `kind: 'notUsed'`, so a reply's
// not-used lines are read back with notUsedOf; a stored Re-read retires the earlier ones (rereadReceipts). A capture handler that used a line only in part says so by returning `notUsed: reason`. Pure.

import { cutAt } from '../text.js';

// The row `kind` of a not-used line in the Problems list.
const NOT_USED_KIND = 'notUsed';

const LINE_MAX = 300;
const plain = reason => String(reason ?? '').trim().replace(/\.$/, '') || 'it was not understood';

/** A Problems row that already words its own message (`entry`, with its `line`), marked as a not-used receipt with its plain `reason`. */
export function asNotUsed(entry, reason) {
    return { ...entry, kind: NOT_USED_KIND, reason: plain(reason) };
}

/**
 * A Problems row for a line of reply `index` that was not used: `reason` is a plain phrase, e.g. "the quantity "a few" is not a
 * number". `moduleId` names the module that did not use it.
 */
export function notUsedRow(moduleId, index, line, reason) {
    const shown = cutAt(String(line ?? '').trim(), LINE_MAX);
    return asNotUsed({ module: moduleId, code: 'NOT_USED', index, line: shown, message: `"${shown}" was not used: ${plain(reason)}.` }, reason);
}

// Whether a row is a receipt of reply `index`. With a swipe's record ID (`sid`) the ID decides: it stays with the reply when an earlier
// message is deleted, while a row's stored number does not. A row with no ID, or a caller with none, goes by the number.
const receiptOf = (row, index, sid) => row?.kind === NOT_USED_KIND
    && (typeof sid === 'string' && typeof row.sid === 'string' ? row.sid === sid : row.index === index);

/**
 * The not-used lines of reply `index` in a Problems list, in the order written: [{ line, reason, moduleId }]. Give `sid` (the shown
 * swipe's record ID) so another swipe's rows are left out; without it the list must be the placed one (turn.problems(), problem-reply.js).
 */
export function notUsedOf(rows, index, sid = null) {
    return (Array.isArray(rows) ? rows : [])
        .filter(row => receiptOf(row, index, sid))
        .map(row => ({ line: row.line, reason: row.reason, moduleId: row.module ?? null }));
}

/**
 * Called as the reply is about to be read again; → `settle(stored)`, told once (later calls do nothing). Stored: the earlier receipts
 * are receipts no more (their rows stay in the Problems list, except one this read wrote again with the same reason, which goes), so each line is listed once. Not stored: the ones this try added are
 * retired instead, and the earlier ones stand. True when a row changed. `rows` is read again at settle time (the same array).
 */
export function rereadReceipts(rows, index, sid = null) {
    const before = new Set(rows.filter(row => receiptOf(row, index, sid)));
    let done = false;
    return stored => {
        if (done) return false;
        done = true;
        const gone = stored ? [...before] : rows.filter(row => !before.has(row) && receiptOf(row, index, sid));
        const fresh = stored ? rows.filter(row => !before.has(row) && receiptOf(row, index, sid)) : [];
        const again = row => fresh.some(next => next.line === row.line && next.reason === row.reason && (next.module ?? null) === (row.module ?? null));
        for (const row of gone) {
            delete row.kind;
            const at = rows.indexOf(row);   // (-1 when the row has left the list already: trimmed, cleared, another chat)
            if (at >= 0 && again(row)) rows.splice(at, 1);
        }
        return gone.length > 0;
    };
}
