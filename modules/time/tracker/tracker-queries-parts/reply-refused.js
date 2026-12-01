// Reads a time or quest line a reply's receipt kept as "not used", with the reason the Director's problem list holds for it.

const NOT_USED = /^Director: (.*) \(not used\)$/su;

/** A "(not used)" receipt → { glyph: 'warn', line, detail, applied: false, receipts }, else null. `problems`: the Director's, matched by the receipt's rev. */
export function refusedLine(receipt, problems) {
    const found = NOT_USED.exec(String(receipt?.summary ?? ''));
    if (!found) return null;
    const why = problems.filter(problem => problem.rev === receipt.rev).map(problem => String(problem.text ?? '').trim()).filter(Boolean).join(' ');
    return { glyph: 'warn', line: found[1].slice(0, 240), detail: why.slice(0, 240) || null, applied: false, receipts: [receipt.id] };
}
