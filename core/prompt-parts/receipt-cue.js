// The cue a receipt tells the narrator under [Happened]: the receipt's own `summary`, one line of plain text.
// Pure: no state, no DOM. Callers (the prompt assembly, the turn's prelude and the inspector) show the same words
// the reader sees on the receipt, so a reply and its replay tell the narrator the same thing.

/** The cue text of one receipt: its `summary` when it has one, otherwise '' (nothing is told). A receipt with `data.numbered` (texts) is told as those, numbered from 1. */
export function receiptCue(receipt) {
    const numbered = Array.isArray(receipt?.data?.numbered) ? receipt.data.numbered.filter(item => typeof item === 'string' && item.trim()) : [];
    if (numbered.length) return numbered.map((item, at) => `${at + 1}. ${item.replace(/\s+/gu, ' ').trim()}`).join('\n');
    return typeof receipt?.summary === 'string' ? receipt.summary : '';
}
