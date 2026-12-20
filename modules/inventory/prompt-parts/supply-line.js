// The one Supplies line's phrases: yours first, then in bags and on mounts, then each companion's (holder named) and what is stored at the place
// where the scene is ("at <place>"). Pure over the listItems rows; the tail packs the phrases into the line.

import { oneLine } from '../../../core/text.js';
import { carrierOf } from '../carrier-of.js';
import { itemPhrase } from './phrases.js';
import { partPhrase } from './packing.js';

// Where a row lies, as the words that start its part: "", "in Leather pack", "Ys", "Ys, on Brown mare", "at North-Mire stable, in Old chest".
function whereOf(inventory, row, { mountOf, ownerLabel }) {
    const holder = row.in ? inventory?.stacks?.[row.in] : null;
    const mount = row.mount ?? mountOf(row);
    const name = holder ? oneLine(String(inventory?.defs?.[holder.def]?.name ?? 'a pack')).slice(0, 60) : '';
    const box = holder ? `${carrierOf(inventory, holder)?.kind === 'mount' ? 'on' : 'in'} ${name}` : mount ? `on ${mount}` : '';
    return [row.owner === 'party' ? '' : ownerLabel(row.owner), row.place !== undefined ? `at ${row.place}` : '', box].filter(Boolean).join(', ');
}

/**
 * The phrases of `rows` (the supplies, any owner or place): your loose ones first, then one part for each holder or place. `asOne` joins same-named
 * ones; `namesOnly` leaves their notes out (told when there is no room for them); `noteChars` as itemPhrase takes it.
 */
export function supplyPhrases(inventory, rows, { asOne, mountOf, ownerLabel, noteChars = 80, namesOnly = false }) {
    const groups = new Map([['', []]]);
    for (const row of rows) {
        const where = whereOf(inventory, row, { mountOf, ownerLabel });
        groups.set(where, [...(groups.get(where) ?? []), row]);
    }
    const bare = row => (namesOnly ? { ...row, note: '', notes: [] } : row);
    return [...groups].flatMap(([where, list]) => {
        const phrases = asOne(list).map(row => itemPhrase(bare(row), noteChars));
        return where && phrases.length ? [partPhrase(where, phrases[0]), ...phrases.slice(1)] : phrases;
    });
}
