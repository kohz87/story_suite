// The reader's skills a kill of this reply was made with (rule mark killPractice, owner, 12 Dec: three kills "with Mori" and no practice line): read from the
// receipts of its death lines, which carry their `how:` words only when those name the reader (people meters/npc-lines-parts/death.js). Pure.

import { namesOf } from './former.js';

const escaped = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const plain = text => String(text ?? '').normalize('NFKC').replace(/[‘’ʼ]/g, "'").trim();

/** `text` with `name` (whole words) blanked out, or null when it is not there: a one-word name as it is written (so "riding" is not Riding), a longer one in any case. */
function without(text, name) {
    const words = new RegExp(`(?<![\\p{L}\\p{N}])${escaped(name)}(?![\\p{L}\\p{N}])`, /\s/u.test(name) ? 'giu' : 'gu');
    const rest = text.replace(words, ' | ');
    return rest === text ? null : rest;
}

/** The ids of the skills in `rows` that the reader's own kills in `receipts` name (by a former name too; the longest name first: Shadow Step is not also Shadow). */
export function killSkills(receipts, rows) {
    const named = (rows ?? []).flatMap(row => namesOf(row, rows).map(name => ({ id: row?.id, name: plain(name) }))).filter(row => row.name).sort((a, b) => b.name.length - a.name.length);
    const found = new Set();
    for (const receipt of Array.isArray(receipts) ? receipts : []) {
        if (receipt?.data?.died !== true || typeof receipt.data.byYou !== 'string') continue;
        let how = plain(receipt.data.byYou);
        for (const { id, name } of named) {
            const rest = without(how, name);
            if (rest === null) continue;
            found.add(id);
            how = rest;
        }
    }
    return [...found].sort();
}
