// The region a place the story made lies in (owner, 29 Dec: "Saltreach", an inlet by Marshledger the story once wrote as a region, was copied onto every
// later spot, the ones in Thousand Sails too). One in a pack's town is in the town's region, whatever the story writes; so is one outside told from at most
// 20 km off (a copse 300 m from Oxbow Court was filed under the last town's region), and one farther off whose region no pack knows. A region set on purpose (`regionBy`) stays. Pure.

import { toldAt } from './capture-parts/told-words.js';
import { keyOf } from './domain.js';
import { isOpenKind } from './map-parts/outside.js';
import { packRegions, regionReader } from './region-key.js';
import { anchorPlace, inRegionOnly, townOf } from './told-from.js';
import { packPlace, worldOf } from './world.js';

// The pack's place a joined-world place is, or whose town it is in; null for none.
const NEAR_KM = 20;
const packTown = (world, place) => [place, place ? townOf(world, place) : null].find(each => each && !each.storyMade && each.region) ?? null;

/**
 * The region of the pack's town for a story's `spot` `{ name, parent?, told?, region }`, or '' to leave the one it has. `same(a, b)`: whether two
 * texts are one region; `known(text)`: whether a pack knows it.
 */
function betterRegion(world, spot, { same, known }) {
    const town = townOf(world, spot);
    const inside = town && !town.storyMade && town.region ? town : null;
    const told = inside ? null : toldAt(spot.told);
    const said = told && (told.km <= NEAR_KM || !known(spot.region)) ? told : null;
    const from = inside ?? (said ? packTown(world, anchorPlace(world, said.of, null)) : null);
    return from && !same(from.region, spot.region) ? from.region : '';
}

function reading(pack, query) {
    const rows = packRegions(query);
    const { key, name } = regionReader(rows);
    const keys = new Set([...rows.map(row => key(row?.id)), ...(pack.places ?? []).map(place => key(place.region))].filter(Boolean));
    return { name, same: (a, b) => key(a) === key(b), known: text => keys.has(key(text)) };
}

/**
 * Whether the atlas place `place` lies in open country though its name reads "X / Spot": X is only a region (told-from.js inRegionOnly), or, for a wild
 * spot or a road, a name no map knows as a town ("Eastern Floodplain / Birch-Bluff", 400 m south of Glassdock, was put by a town made up for the floodplain).
 */
export function inOpen(world, place, query) {
    const [head, ...rest] = String(place.name).split(' / ');
    if (!rest.length) return false;
    if (inRegionOnly(world, place.name, place.region, namesRegion(query))) return true;
    const found = world.find(head);
    return isOpenKind(place.kind) && (!found || Boolean(found.storyMade && !found.kind && !found.parent && !found.told));
}

// Whether `text` names a region of the packs (id, name or alias).
function namesRegion(query) {
    const rows = packRegions(query);
    const { key } = regionReader(rows);
    const keys = new Set(rows.map(row => key(row?.id)));
    return text => Boolean(keyOf(text)) && keys.has(key(text));
}

/** The saved places whose region is not the one they lie in → `[{ id, region }]` (what `atlas.visit` with `regions: true` mends). */
export function wrongRegions(atlas, pack, query) {
    const world = worldOf(atlas, pack);
    const read = reading(pack, query);
    return Object.values(atlas?.places ?? {}).flatMap(own => {
        const row = own.regionBy ? null : world.find(own.id);
        const region = row?.storyMade ? betterRegion(world, row, read) : '';
        return region ? [{ id: own.id, region }] : [];
    });
}

/**
 * The region the scene's place line should have, by its name, for `{ name, at, region }` as the story wrote them; '' to leave it. A place the reader (or a
 * landmark line) gave a region has that one. A name whose first part is its own region ("Saltreach / Ferry"), not on the map yet, is left as written
 * unless a pack has that region: its region tells the map that it is in no town (told-from.js inRegionOnly).
 */
export function regionFor(atlas, pack, query, { name = '', at = '', region = '' } = {}) {
    if (!keyOf(name) || packPlace(pack, name)) return '';
    const world = worldOf(atlas, pack);
    const read = reading(pack, query);
    const row = world.find(name);
    if (row && !row.storyMade) return '';
    const own = row?.atlasId ? atlas.places[row.atlasId] : null;
    if (own?.regionBy) return own.region && !read.same(own.region, region) ? read.name(own.region) : '';
    const head = String(name).split(' / ')[0];
    if (!row && !world.find(head) && !namesRegion(query)(head) && inRegionOnly(world, name, region)) return '';
    const better = betterRegion(world, { name: row?.name ?? name, parent: row?.parent ?? null, told: row?.told ?? at, region }, read);
    return better ? read.name(better) : '';
}
