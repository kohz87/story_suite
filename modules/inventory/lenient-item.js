// A slightly wrong item line is understood when its meaning is plain (B1, bag-engine item 3): a count written after the name ("Rope x3",
// "Rope (×3)", "Rope, qty: 3"), before it ("3 x Rope"), or on its own after it ("Rope | x3"). A line that is not plain is refused with a
// reason the reader can act on (no name; a quantity that is not a number; a label with no | before it), so it is listed as not used. Pure.

import { labelOf, parseCount } from '../scene/domains/common.js';

const QTY_LABELS = ['qty', 'quantity', 'count'];
// A count at the end of a name ("Rope x3", "Rope ×3") or at its start ("3 x Rope"). The x needs a space before it (× may touch), and the
// name beside it ends or starts with no digit, so "Box 2" and "timber 4 x 4" stay names.
const TRAILING = [
    /^(.*[^\s\d])(?:\s+[x×]|\s*×)\s*(\d{1,4})$/i,
    /^(.*[^\s(])\s*\(\s*[x×]\s*(\d{1,4})\s*\)$/i,
    /^(.*[^\s,;(])\s*(?:[,;]\s*|\(\s*)(?:qty|quantity|count)\s*:\s*[x×]?\s*(\d{1,4})\s*\)?$/i,
];
const LEADING = /^(\d{1,4})\s*[x×]\s+([^\s\d].*)$/i;
const ALONE = /^(?:[x×]\s*(\d{1,4})|(\d{1,4})\s*[x×])$/i;
const UNPIPED = /(?:^|[\s,;(])(qty|quantity|count|note|desc|description|slot|kind|rarity)\s*:/i;

// The name with a count written in it taken out: { name, qty } or null.
function counted(name) {
    for (const pattern of TRAILING) {
        const found = pattern.exec(name);
        if (found) return { name: found[1].trim(), qty: found[2] };
    }
    const first = LEADING.exec(name);
    return first ? { name: first[2].trim(), qty: first[1] } : null;
}

/**
 * An item line read leniently: `{ ok: true, line, changed }` (the line with its name and quantity put plainly; `changed` when a count was
 * moved to the quantity), or `{ ok: false, reason }`. Lines of other kinds are passed through unchanged.
 */
export function lenientItemLine(line) {
    if (line?.kind !== 'item') return { ok: true, line, changed: false };
    let name = String(line.name ?? '').trim();
    if (!name) return { ok: false, reason: 'it has no item name' };
    const labelled = labelOf(line, ...QTY_LABELS);
    let qty = labelled;
    let text = line.text;
    let changed = false;
    if (labelled === null) {
        const inName = counted(name);
        const alone = inName ? null : ALONE.exec(String(text ?? '').trim());
        if (inName) ({ name, qty } = inName);
        else if (alone) [qty, text] = [alone[1] ?? alone[2], ''];
        changed = Boolean(inName || alone);
    }
    const unpiped = UNPIPED.exec(name);
    if (unpiped) return { ok: false, reason: `"${unpiped[1]}:" needs a | before it` };
    if (qty !== null) {
        // ("×2" and "x2" in the quantity itself are the number)
        const n = parseCount(String(qty).replace(/^\s*[x×]\s*(?=\d)/i, ''));
        if (n === null) return { ok: false, reason: `the quantity "${qty}" is not a number` };
        qty = String(n);
    }
    if (!changed && qty === labelled) return { ok: true, line, changed };
    const labels = Object.assign(Object.create(null), line.labels ?? {});
    for (const key of Object.keys(labels)) if (QTY_LABELS.includes(key.trim().toLowerCase())) delete labels[key];
    if (qty !== null) labels.qty = qty;
    return { ok: true, line: { ...line, name, text, labels }, changed };
}
