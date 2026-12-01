// The not-used receipt (B1, bag-engine item 3): a change line the story wrote that no module used, with the plain reason. It is a row of the
// reply's Problems list (the one per-reply store every module writes to, core/turn/session.js problem()), told by `kind: 'notUsed'`, so the Changes
// view (the time lane and the UI lane) lists a reply's not-used lines through notUsedOf. Pure.

import { cutAt } from '../../core/text.js';

/** The row `kind` of a not-used line in the Problems list. */
export const NOT_USED_KIND = 'notUsed';

const LINE_MAX = 300;

/**
 * A Problems row for a line of reply `index` that was not used: `reason` is a plain phrase (no full stop), e.g. "the quantity "a few" is
 * not a number". `moduleId` names the module that did not use it (the story's own lines: 'inventory').
 */
export function notUsedRow(moduleId, index, line, reason) {
    const shown = cutAt(String(line ?? '').trim(), LINE_MAX);
    const why = String(reason ?? '').trim().replace(/\.$/, '') || 'it was not understood';
    return {
        module: moduleId,
        code: 'NOT_USED',
        kind: NOT_USED_KIND,
        index,
        line: shown,
        reason: why,
        message: `"${shown}" was not used: ${why}.`,
    };
}

/** Whether a Problems row is a not-used receipt. */
export function isNotUsed(row) {
    return row?.kind === NOT_USED_KIND;
}

/** The not-used lines of reply `index` in a Problems list, in the order written: [{ line, reason, moduleId }]. */
export function notUsedOf(rows, index) {
    return (Array.isArray(rows) ? rows : [])
        .filter(row => isNotUsed(row) && row.index === index)
        .map(row => ({ line: row.line, reason: row.reason, moduleId: row.module }));
}
