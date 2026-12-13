// What lives at a place, from the packs: its own list, else its region's when it is wild country.

import { nearestByName } from './by-name.js';
import { isRecord, keyOf } from './domain.js';
import { tradeAt } from './trade.js';

// Only a place said to be open country has its region's beasts: a tavern no town is named for is not wild, and a dungeon or a strange site needs a list of its own.
const WILD = /\b(?:wilds?|wilderness|forests?|woods?|woodland|jungle|roads?|highway|trails?|tracks?|paths?|pass|camps?|campsite|ruins?|hills?|hillside|highlands?|ridge|cliffs?|moors?|moorland|marsh(?:es)?|fens?|swamps?|bogs?|mountains?|peaks?|valleys?|gorge|ravine|canyon|rivers?|riverbank|streams?|ford|lakes?|lakeshore|shores?|coast|beach|islands?|isle|plains?|grasslands?|steppes?|savanna|deserts?|dunes?|wastes?|wastelands?|barrens|tundra|glacier|icefield|meadows?|clearing|glade|caves?|cavern)\b/i;
// "forest cottage", "river port", "inn on the north road": under a roof or among people, whatever else the kind says.
const BUILT = /\b(?:inn|tavern|taproom|house|home|cottage|cabin|hut|farm|farmstead|barn|mill|hall|manor|estate|palace|shop|store|market|workshop|forge|temple|shrine|chapel|abbey|church|monastery|tower|castle|keep|fort|fortress|gate|gatehouse|toll|office|room|ship|boat|barge|town|city|village|hamlet|port|harbou?r|quay|dock|settlement|district)s?\b/i;
const wild = kind => WILD.test(kind) && !BUILT.test(kind);
const beastsOf = entry => (Array.isArray(entry?.beasts) ? entry.beasts.filter(name => typeof name === 'string' && name.trim()).map(name => name.trim()) : null);

/** `(entry) => [names] | null` for a pack's place entry or a place the story made (its region by id, name or other name). `regions`: the packs' records of that kind. */
export function beastReader(regions) {
    const byRegion = new Map();
    const known = regions.filter(region => isRecord(region) && beastsOf(region)?.length);
    for (const region of known) byRegion.set(keyOf(String(region.id ?? '')), beastsOf(region));
    for (const region of known) for (const name of [region.name, ...(Array.isArray(region.aliases) ? region.aliases : [])]) if (typeof name === 'string' && !byRegion.has(keyOf(name))) byRegion.set(keyOf(name), beastsOf(region));
    return entry => beastsOf(entry) ?? (wild(String(entry?.kind ?? '')) ? byRegion.get(keyOf(String(entry.region ?? ''))) ?? null : null);
}

/** The beasts told at `here`: its own place's, else those of the place its name says it lies in ("Old Camp in Witchwood Forest"); none in or by name within a place with a market. */
export const beastsAt = (world, here) => (tradeAt(world, here) ? [] : nearestByName(world, here, place => Array.isArray(place.beasts))?.beasts ?? []);
