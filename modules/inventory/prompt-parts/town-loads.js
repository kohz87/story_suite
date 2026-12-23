// What the party's wagon or pack animal carries while it stands elsewhere in the scene's town, for the tail: "On Ash wagon at Watch Stores (same town): Rations ×24,
// Rope ×2". A story line can use and unload it from there (mount-town.js says which mounts), so the narrator is told that it is not gone: names and counts only,
// supplies first, one line a mount. Pure.

import { oneLine } from '../../../core/text.js';
import { trimText } from '../../scene/names.js';
import { townMounts } from '../mount-town.js';
import { itemText } from '../validate.js';
import { pack } from './packing.js';
import { atScene } from './place-lines.js';
import { isSupply } from './supply.js';

const LINE = 200;
const MORE = ', …';

// "at Watch Stores" where the words name a spot; words that only say how it stands ("parked behind the tannery") are on the Mounts line already.
function spotWords(where, place) {
    const text = oneLine(String(place ?? ''));
    return !text || oneLine(String(where ?? '')).startsWith(text) && !/^(?:[Tt]he\s+)?\p{Lu}/u.test(text) ? '' : ` at ${trimText(text, 45)}`;
}

/** `[{ rows, line(room) }]`, one for each such mount with a load among the rows `left` (each with its `place`; a mount's also `mount`): `line` is the text in `room` characters, or null. */
export function townLoads(state, query, left, asOne) {
    const domains = state?.domains ?? {};
    const here = domains.scene?.place?.name ?? '';
    const away = left.filter(row => row.mount && !atScene(row, here));
    if (!here || !away.length) return [];
    const ctx = { read: name => domains[name], query: (name, args) => query?.(name, args) ?? null };
    const keys = townMounts(ctx, domains.inventory);
    return [...keys].map(key => domains.scene.mounts[key]).flatMap(mount => {
        const rows = away.filter(row => row.mount === mount.name);
        if (!rows.length) return [];
        const phrases = asOne([...rows.filter(isSupply), ...rows.filter(row => !isSupply(row))]).map(row => itemText(row.name, row.qty));
        const label = `On ${oneLine(mount.name)}${spotWords(mount.where, rows[0].place)} (same town)`;
        const line = room => {
            const said = pack(label, phrases, Math.min(room, LINE) - MORE.length);
            return said.lines.length ? `${said.lines[0]}${said.taken < phrases.length ? MORE : ''}` : null;
        };
        return [{ rows, line }];
    });
}
