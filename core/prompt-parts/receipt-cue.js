// The cue a receipt tells the narrator under [Happened]: the receipt's own `summary`, one line of plain text.
// Pure: no state, no DOM. Callers (the prompt assembly, the turn's prelude and the inspector) show the same words
// the reader sees on the receipt, so a reply and its replay tell the narrator the same thing.

/** The cue text of one receipt: its `summary` when it has one, otherwise '' (nothing is told). */
export function receiptCue(receipt) {
    return typeof receipt?.summary === 'string' ? receipt.summary : '';
}
