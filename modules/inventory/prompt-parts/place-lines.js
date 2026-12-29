// What is left at each place, as the tail tells it: in full where the scene is, names only in the same town (the same text before " / "),
// nothing elsewhere. A mount stabled somewhere is judged by its own place, so one stabled across town never makes the whole place "here".
// A base the reader marked ("My base"), while you are away from it and not in its town, is told by one short line (baseLines).
// What an item line can reach is reach.js's and is not changed here.

import { foldKey, oneLine } from '../../../core/text.js';
import { samePlace, namesPlace } from '../reach.js';
import { sameSpot } from '../near-spot.js';
import { isGone } from '../mount-words.js';
import { placePhrases } from './tail-groups.js';

const townOf = text => foldKey(String(text ?? '').split(' / ')[0]).replace(/^the\s+/, '');

/**
 * Whether a row left somewhere (`place`; a stabled mount's load also `mount`) is where the scene is. A mount's free words, "halted beside the gate of Oxbow Court",
 * may name the scene (not "impounded at Oxbow Court"); "Harrow / Stable" is a place of its own.
 */
export const atScene = (row, here) => samePlace(here, row.place) || sameSpot(here, row.place) || (Boolean(row.mount) && !String(row.place).includes(' / ') && !isGone(row.place) && namesPlace(row.place, here));

/**
 * The parts to tell for the rows `left` (each with its `place`; a stabled mount's load also with `mount`, its name), as `[{ label, phrases }]`, the
 * places in order. `here` is the scene's place; `asOneEach` joins same-named things that lie together.
 */
export function placeParts(inventory, left, here, asOneEach) {
    const town = townOf(here);
    const out = [];
    for (const place of [...new Set(left.map(item => item.place))].sort()) {
        const rows = left.filter(item => item.place === place);
        const full = rows.filter(row => atScene(row, here));
        const near = rows.filter(row => !atScene(row, here) && town && townOf(place) === town);
        if (full.length) {
            // (a stabled mount's load is told as the mount carrying it: "Peat handcart, carrying Dried plums ×3")
            const onMounts = [...new Set(full.filter(item => item.mount && !item.in).map(item => item.mount))]
                .map(name => `${name}, carrying ${placePhrases(inventory, full.filter(item => item.mount === name), asOneEach).join(' and ')}`);
            out.push({ label: `At ${place} (here)`, phrases: [...placePhrases(inventory, full.filter(item => !item.mount), asOneEach), ...onMounts] });
        }
        if (near.length) out.push({ label: `At ${place} (same town, not here)`, phrases: [...new Set(near.map(row => row.name))] });
    }
    return out;
}

/** The most names a base's line tells; the count says the rest. */
export const BASE_NAMES = 4;

/**
 * One line for each base (`bases`, place names) that has things left at it, is not where the scene is and is not in its town (those are told by
 * placeParts): "Your base at Hollin Mill: 7 things kept there (Spare bowstrings, Winter cloak, Oil lamp, Rope, ...)." `left` are the rows left at places
 * (each with its `place`; a stabled mount's load also `mount`); things that lie together and are alike count as one.
 */
export function baseLines(left, here, bases, asOneEach) {
    const town = townOf(here);
    const out = [];
    for (const base of Array.isArray(bases) ? bases : []) {
        if (samePlace(here, base) || (town && townOf(base) === town)) continue;
        const rows = left.filter(row => samePlace(base, row.place) && !(row.mount && namesPlace(row.place, here)));
        const names = [...new Set(asOneEach(rows).map(row => oneLine(String(row.name ?? '')).slice(0, 80)))];
        if (!names.length) continue;
        const shown = names.slice(0, BASE_NAMES).join(', ') + (names.length > BASE_NAMES ? ', ...' : '');
        out.push(`Your base at ${oneLine(String(base)).slice(0, 80)}: ${names.length} ${names.length === 1 ? 'thing' : 'things'} kept there (${shown}).`);
    }
    return out;
}
