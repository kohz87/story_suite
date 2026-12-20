// What is left at each place, as the tail tells it: in full where the scene is, names only in the same town (the same text before " / "),
// nothing elsewhere. A mount stabled somewhere is judged by its own place, so one stabled across town never makes the whole place "here".
// What an item line can reach is reach.js's and is not changed here.

import { foldKey } from '../../../core/text.js';
import { samePlace, namesPlace } from '../reach.js';
import { placePhrases } from './tail-groups.js';

const townOf = text => foldKey(String(text ?? '').split(' / ')[0]).replace(/^the\s+/, '');

/**
 * The parts to tell for the rows `left` (each with its `place`; a stabled mount's load also with `mount`, its name), as `[{ label, phrases }]`, the
 * places in order. `here` is the scene's place; `asOneEach` joins same-named things that lie together.
 */
export function placeParts(inventory, left, here, asOneEach) {
    const town = townOf(here);
    // (a mount's free words, "halted beside the gate of Oxbow Court", may name the scene; "Harrow / Stable" is a place of its own)
    const atScene = row => samePlace(here, row.place) || (Boolean(row.mount) && !String(row.place).includes(' / ') && namesPlace(row.place, here));
    const out = [];
    for (const place of [...new Set(left.map(item => item.place))].sort()) {
        const rows = left.filter(item => item.place === place);
        const full = rows.filter(atScene);
        const near = rows.filter(row => !atScene(row) && town && townOf(place) === town);
        if (full.length) {
            // (a stabled mount's load is told as the mount carrying it: "Peat handcart, carrying Dried plums ×3")
            const onMounts = [...new Set(full.filter(item => item.mount && !item.in).map(item => item.mount))]
                .map(name => `${name}, carrying ${placePhrases(inventory, full.filter(item => item.mount === name), asOneEach).join(' and ')}`);
            out.push({ label: `At ${place} (here)`, phrases: [...placePhrases(inventory, full.filter(item => !item.mount), asOneEach), ...onMounts] });
        }
        if (near.length) out.push({ label: `At ${place} (same town, out of reach from here)`, phrases: [...new Set(near.map(row => row.name))] });
    }
    return out;
}
