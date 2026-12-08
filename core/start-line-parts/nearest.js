// The job: the place name nearest to a name nobody has, for "Did you mean …?". Pure.

import { foldKey, oneLine } from '../text.js';

// The number of single-letter changes between two strings.
function distance(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i += 1) {
        const next = [i];
        for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        row = next;
    }
    return row[b.length];
}

/** The name of the place of `world` whose name or alias is nearest to `text`, or null when none is near (more than a third of it differs). */
export function nearestPlace(text, { world, places = [] }) {
    const wanted = foldKey(oneLine(text)).slice(0, 80);
    let best = null;
    let least = Math.max(2, Math.floor(wanted.length / 3)) + 1;
    for (const place of places.filter(entry => entry.pack === world)) {
        for (const word of [place.name, ...(place.aliases ?? [])]) {
            const found = distance(wanted, foldKey(oneLine(word)).slice(0, 80));
            if (found < least) { best = place.name; least = found; }
        }
    }
    return best;
}
