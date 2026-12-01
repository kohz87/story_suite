// Story Suite v2, core: the shared "not used" record a receipt carries. A receipt says what it left out of a line it read, and
// why, in one plain sentence: `data.notUsed = { line, reason }`. Any module writes it on its own receipt (notUsedData, spread into
// the receipt's `data`), and the reply's list reads it back (core/notused/read.js). Plain words only: no ids, paths or model names.

/** The key a receipt's `data` uses for its "not used" record. */
export const NOT_USED = 'notUsed';

const LINE_CHARS = 160;
const REASON_CHARS = 240;
const flat = text => String(text ?? '').replace(/\s+/g, ' ').trim();

/**
 * `{ notUsed: { line, reason } }` to spread into a receipt's `data`: the line as the reader's text has it (clipped) and the reason as
 * one sentence with a full stop. A blank reason reads "It was not used."
 */
export function notUsedData(line, reason) {
    const text = flat(reason).slice(0, REASON_CHARS);
    const sentence = text === '' ? 'It was not used.' : /[.!?]$/.test(text) ? text : `${text}.`;
    return { [NOT_USED]: { line: flat(line).slice(0, LINE_CHARS), reason: sentence } };
}
