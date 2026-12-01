// The change lines that give an item to a person and take it back (B2, bag-engine item 3): `- item Yew bow | to: Sai` gives it, and
// `+ item Yew bow | from: Sai` takes it back when Sai holds a keepsake of that name. A `from:` that names no such holder is not this
// (it is a place or a plain origin: left-place.js). Pure: the caller passes the holders of the item's name.

import { labelOf } from '../scene/domains/common.js';
import { cleanName } from '../scene/names.js';

const keyOf = text => cleanName(String(text ?? '')).toLowerCase();

/**
 * `{ op: 'give', person }` for a `-` item line with `| to: <person>`; `{ op: 'take', person }` for a `+` item line whose `| from:` names one
 * of `holders` (their names as written in NPC State); null for any other line.
 */
export function keepsakeLineOf(line, holders = []) {
    if (line?.op === '-') {
        const to = labelOf(line, 'to');
        const person = to === null ? '' : cleanName(to);
        return person ? { op: 'give', person } : null;
    }
    if (line?.op === '+') {
        const from = labelOf(line, 'from');
        if (from === null) return null;
        const hit = holders.find(name => keyOf(name) === keyOf(from));
        return hit === undefined ? null : { op: 'take', person: hit };
    }
    return null;
}
