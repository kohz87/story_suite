// The name a change line's place is stored under (B2 item 2): a place something is already left at, else the map's or a pack's place of that
// name or alias, else the name as written. The same words then always reach the same pile.

import { knownPlaces } from '../scene/place-known.js';
import { placeName } from './left-place.js';

/** `written` (a line's place, as left-place.js reads it) as the inventory stores it. */
export function storedPlace(ctx, inv, written) {
    const left = [...new Set(Object.values(inv?.stacks ?? {}).map(stack => stack.place).filter(Boolean))].sort();
    const rows = [...left.map(name => ({ name })), ...knownPlaces(ctx)];
    for (const row of rows) {
        const names = [row?.name, ...(Array.isArray(row?.aliases) ? row.aliases : [])].filter(name => typeof name === 'string' && name);
        if (typeof row?.name === 'string' && names.includes(placeName(written, names))) return row.name;
    }
    return placeName(written);
}
