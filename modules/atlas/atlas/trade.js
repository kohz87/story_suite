// What a place makes (cheap there) and lacks (dear there), from the packs: its own lists, else its region's when people live and trade there.

import { nearestByName } from './by-name.js';
import { cleanWord, isRecord, keyOf } from './domain.js';

// The classes of a pack's place kinds (`placeKinds`) that have a market of their region's: not a site, a wild or a dungeon.
const SETTLED = new Set(['capital', 'city', 'town', 'village', 'outpost']);
const goods = list => (Array.isArray(list) ? list : []).filter(name => typeof name === 'string' && name.trim()).map(name => name.trim());
const listsOf = entry => ({ makes: goods(entry?.makes), lacks: goods(entry?.lacks) });
const any = lists => lists.makes.length > 0 || lists.lacks.length > 0;

/** `(entry) => { makes, lacks } | null` for a pack's place entry or a place the story made (`made`; its region by id, name or other name). `regions`, `placeKinds`: the packs' records of those kinds. */
export function tradeReader(regions, placeKinds) {
    const known = regions.filter(isRecord);
    const byRegion = new Map(known.map(region => [keyOf(String(region.id ?? '')), listsOf(region)]));
    for (const region of known) for (const name of [region.name, ...(Array.isArray(region.aliases) ? region.aliases : [])]) if (typeof name === 'string' && !byRegion.has(keyOf(name))) byRegion.set(keyOf(name), listsOf(region));
    const classes = Object.fromEntries(placeKinds.filter(isRecord).flatMap(Object.entries).map(([kind, klass]) => [cleanWord(kind, { lower: true }), klass]));
    return entry => {
        const own = listsOf(entry);
        if (any(own)) return own;
        const kind = cleanWord(entry.kind, { lower: true });
        const region = byRegion.get(keyOf(String(entry.region ?? '')));
        const klass = Object.hasOwn(classes, kind) ? classes[kind] : kind;
        // (a camp the story pitched is no market, as a pack's fort or depot is)
        return region && any(region) && SETTLED.has(klass) && !(entry.made && klass === 'outpost') ? region : null;
    };
}

/** The lists that hold at `here`: its own place's, else those of the town its name says it lies in ("Auvoth / Pale Market" gives Auvoth's); null for none. */
export const tradeAt = (world, here) => nearestByName(world, here, place => Boolean(place.trade))?.trade ?? null;
