// The new-day line: after the story clock moved, which supplies the latest reply did not already change (so the narrator is not asked to
// take food down twice), and the line that names them. Worked out from the state now and the state before that reply, so a swipe,
// a Re-read and a reload read the same.

import { isSupply } from './supply.js';
import { listItems } from '../queries.js';
import { promptNote } from './phrases.js';

const LINE_MAX = 320;
const NAME_MAX = 40;
const low = text => String(text ?? '').trim().toLowerCase();

// One supply of one owner at one place (or carried): its total count and its notes, as the narrator reads them. (A thing on a stabled mount is
// told at the mount's place, which the tail gives it; the stored state has no place for it, so a mount's is not part of the key.)
const keyOf = row => JSON.stringify([low(row.name), row.owner, row.mount ? null : row.place ?? null]);
function totals(rows) {
    const out = new Map();
    for (const row of rows.filter(isSupply)) {
        const key = keyOf(row);
        const one = out.get(key) ?? { qty: 0, notes: new Set() };
        one.qty += row.qty;
        const note = low(promptNote(row.note));
        if (note) one.notes.add(note);
        out.set(key, one);
    }
    return new Map([...out].map(([key, one]) => [key, `${one.qty}|${[...one.notes].sort().join(';')}`]));
}

/**
 * The names of the supplies among `rows` (listItems rows told this reply) that the latest reply left as they were: the same total count and notes in
 * `inventory` now (every stack, told or not) and in that of the state `before` it. A supply it added is changed. A companion's is named with its holder (`nameOf(owner)`), one at a place with the place.
 */
export function unchangedSupplyNames(rows, inventory, before, nameOf) {
    const was = totals(listItems(before?.domains?.inventory, null, null, true));
    const now = totals(listItems(inventory, null, null, true));
    const seen = new Set();
    const names = [];
    for (const row of rows.filter(isSupply)) {
        const key = keyOf(row);
        if (seen.has(key) || was.get(key) !== now.get(key)) continue;
        seen.add(key);
        const name = String(row.name ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
        names.push(row.place !== undefined ? `${name} (at ${row.place})` : row.owner === 'party' ? name : `${name} (${nameOf(row.owner)})`);
    }
    return names;
}

/** The new-day line for `days` story days gone by and the unchanged supplies `names` (about 320 characters; null with none). `told`: a separate model writes the item lines, so the story is asked to show it. */
export function upkeepCue(days, names, { told: kept = false } = {}) {
    if (!names.length) return null;
    const head = `${days === 1 ? '1 day has' : `${days} days have`} passed and these supplies were not changed for it: `;
    const foot = kept ? '. If the party used any, say so in the story, with how many.' : '. If the party used any, write ~ item Name | qty: how many are left (a note for what has no pieces), or qty: 0 when it is gone; if not, write nothing.';
    let told = [];
    for (const name of names) {
        const next = [...told, name];
        const more = names.length - next.length;
        if (head.length + next.join(', ').length + (more ? ` and ${more} more`.length : 0) + foot.length > LINE_MAX && told.length) break;
        told = next;
    }
    const more = names.length - told.length;
    return `${head}${told.join(', ')}${more ? ` and ${more} more` : ''}${foot}`;
}
