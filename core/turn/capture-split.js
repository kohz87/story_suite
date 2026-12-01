// A reply's change lines with each line its kind reads as several (`split`, registry captureEntry) put in as those lines, before any of them runs.

import { runQuery } from '../sdk.js';

/**
 * `lines` with every line its kind splits replaced by the pieces, so each runs as if it had been written: its own command, receipt and line mark.
 * `split(line, { rules, query, settings })` gets the reply's rule marks (`marks`), queries over `state` (the one the reply's lines start from) and
 * its module's settings; null, a throw or a list of fewer than two leaves the line as written. `index` stays in the order the lines run.
 */
export function splitLines(lines, { kindOf, marks, registry, store, settings, state }) {
    const query = (name, args) => runQuery(registry, state, name, args, { receipts: () => store.receipts?.() ?? [] });
    let added = 0;
    return lines.flatMap(line => {
        const entry = kindOf(line);
        let pieces = null;
        if (entry?.split) {
            try { pieces = entry.split(line, { rules: marks, query, settings: id => settings?.(id ?? entry.moduleId) ?? {} }); } catch { pieces = null; }
        }
        const out = Array.isArray(pieces) && pieces.length > 1 ? pieces : [line];
        const first = line.index + added;
        added += out.length - 1;
        return Number.isInteger(line.index) ? out.map((piece, n) => ({ ...piece, index: first + n })) : out;
    });
}
