// The cue a receipt tells the narrator under [Happened]: the receipt's own `summary`, one line of plain text, less the part a receipt keeps for
// the reader alone (`data.aside`, its last words: the practice a roll gave). Pure: no state, no DOM. Callers (the prompt assembly, the turn's
// prelude and the inspector) share it, so a reply and its replay tell the narrator the same thing.

/** The cue text of one receipt: its `summary` (without a closing `data.aside`) when it has one, otherwise '' (nothing is told). */
export function receiptCue(receipt) {
    const summary = typeof receipt?.summary === 'string' ? receipt.summary : '';
    const aside = receipt?.data?.aside;
    return typeof aside === 'string' && aside && summary.endsWith(aside) ? summary.slice(0, -aside.length) : summary;
}
