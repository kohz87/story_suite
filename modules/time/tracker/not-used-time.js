// Story Director v2, tracker part: the receipt data a time line adds when the line was not used, or was read in part, and the
// moved-days entry when a stretch moved the date. The reason is the plain sentence the time reader already gives for the Problems list.

import { notUsedData } from '../../../core/notused/record.js';
import { movedNote } from './moved-days.js';

/**
 * The receipt `data` a time line adds: `{ notUsed: { line, reason } }` when `reason` is set (the line was not used or was cut), and
 * `moved: { days, text }` when `from` → `to` crosses a day boundary (pass them only for a stretch, a line that moves the clock). `{}`
 * when there is nothing to say.
 */
export function timeNotUsedData({ calendar, line, reason = '', from, to }) {
    const notes = reason ? notUsedData(line, reason) : {};
    const moved = movedNote(calendar, from, to);
    return { ...notes, ...(moved ? { moved } : {}) };
}
