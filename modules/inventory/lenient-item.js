// A slightly wrong item line is understood when its meaning is plain (B1, bag-engine item 3): a count written after the name ("Rope x3",
// "Rope ×3"), before it ("3 x Rope"), or as a bare count with no label. A line that is not plain is refused with a reason the reader can
// act on (no name; a quantity that is not a number), so the caller can list it as not used. Pure.

import { labelOf, parseCount } from '../scene/domains/common.js';

const QTY_LABELS = ['qty', 'quantity', 'count'];
// A count at the end of a name ("Rope x3", "Rope ×3") or at its start ("3 x Rope"); both need the x so a name's own digits stay.
const TRAILING = /^(.*\S)\s*[x×]\s*(\d{1,4})$/i;
const LEADING = /^(\d{1,4})\s*[x×]\s+(\S.*)$/i;

/**
 * An item line read leniently: `{ ok: true, line, changed }` (the line with its name and quantity put plainly; `changed` when a count was
 * moved out of the name), or `{ ok: false, reason }`. Lines of other kinds are passed through unchanged.
 */
export function lenientItemLine(line) {
    if (line?.kind !== 'item') return { ok: true, line, changed: false };
    let name = String(line.name ?? '').trim();
    if (!name) return { ok: false, reason: 'it has no item name' };
    const labelled = labelOf(line, ...QTY_LABELS);
    let qty = labelled;
    let changed = false;
    const trailing = TRAILING.exec(name);
    const found = trailing ?? LEADING.exec(name);
    if (found && labelled === null) {
        // (TRAILING: name then count; LEADING: count then name)
        name = (trailing ? found[1] : found[2]).trim();
        qty = trailing ? found[2] : found[1];
        changed = true;
    }
    if (!name) return { ok: false, reason: 'it has no item name' };
    if (qty !== null) {
        const n = parseCount(qty);
        if (n === null) return { ok: false, reason: `the quantity "${qty}" is not a number` };
        qty = String(n);
    }
    const labels = Object.assign(Object.create(null), line.labels ?? {});
    if (qty !== null && qty !== labelled) {
        for (const key of Object.keys(labels)) if (QTY_LABELS.includes(key.trim().toLowerCase())) delete labels[key];
        labels.qty = qty;
    }
    return { ok: true, line: { ...line, name, labels }, changed };
}
