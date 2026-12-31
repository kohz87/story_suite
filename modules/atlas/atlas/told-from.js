// A spot told from a ward of its town ("150 m east of Hulkrow") lies where its words say from where that ward is now, so it follows the ward when the
// reader or a pack moves it; a spot the map only guessed lies on the side of its town its name tells (compass-name.js); one told from the town itself turns with the reader's north as the others do. Worked out from the saved words each time the world is joined; nothing is stored. Also finds the place such words name. Pure.

import { mapSettings } from '../places.js';
import { stepOf, toldAt } from './capture-parts/told-words.js';
import { turnedTo, wayInName } from './compass-name.js';
import { keyOf } from './domain.js';
import { parentOf } from './parent-parts/resolve.js';
import { kmScale } from './where.js';

const finite = place => Number.isFinite(place?.x) && Number.isFinite(place?.y);
const round6 = value => Math.round(value * 1e6) / 1e6;
// Closer than this to the saved point (map units) it is the saved point: the rest is rounding, so an unmoved ward changes nothing at all.
const SAME = 3e-6;
const CENTRE = /^(?:the )?(?:(?:town|city|village)(?:'?s)? )?(?:town|city|village|cent(?:re|er))$/i;

// A place's names under its town, as keys: "Thousand Sails / Lockhead" is "lockhead" in Thousand Sails; its other names count, and the town's.
function shortKeys(world, place, town, heads) {
    const names = [place.key ?? keyOf(place.name), ...(place.aliases ?? []).map(keyOf)];
    const cut = names.map(name => heads.filter(head => name.startsWith(head)).map(head => name.slice(head.length))[0]).filter(Boolean);
    if (place.parent !== town.id) return cut.length ? [...cut, ...names] : [];
    const part = parentOf(place.name, world);
    return [...cut, ...names, ...(part?.parent?.id === town.id ? [keyOf(part.part)] : [])];
}

// A joined world → town id → short key → the first place of the town that goes by it, so many told spots read the places once.
const partsSeen = new WeakMap();
function partsOf(world, town) {
    const towns = partsSeen.get(world) ?? new Map();
    partsSeen.set(world, towns);
    if (!towns.has(town.id)) {
        const heads = [town.key ?? keyOf(town.name), ...(town.aliases ?? []).map(keyOf)].map(head => `${head} / `);
        const parts = new Map();
        world.places.forEach((place, order) => {
            if (place.hidden || place.id === town.id) return;
            for (const key of shortKeys(world, place, town, heads)) if (!parts.has(key)) parts.set(key, { place, order });
        });
        towns.set(town.id, parts);
    }
    return towns.get(town.id);
}

/**
 * The place `text` names for a place in `town` (null: outside any): the town's own spots by their short name first, then a full name, then the
 * town by a word for it ("the town", "the centre"); outside, a spot's short name when only one place has it. Never a pack's hidden place.
 */
export function anchorPlace(world, text, town) {
    const named = String(text).replace(/['’]s cent(?:re|er)\.?$/i, '');
    // (as it is written, then without "the", then without the full stop that ends the words)
    const forms = [named, named.replace(/\s*\.$/, '')].flatMap(form => [form, form.replace(/^the\s+/i, '')]);
    const keys = [...new Set(forms.map(keyOf))].filter(Boolean);
    if (town) {
        const parts = partsOf(world, town);
        const [first] = keys.map(key => parts.get(key)).filter(Boolean).sort((a, b) => a.order - b.order);
        if (first) return first.place;
    }
    const full = keys.map(key => world.find(key)).find(place => place && !place.hidden);
    if (full) return full;
    if (town) return CENTRE.test(String(text).trim().replace(/\s*\.$/, '')) ? town : null;
    const short = world.places.filter(place => !place.hidden && place.name.includes(' / ') && keys.includes(keyOf(place.name.split(' / ').slice(1).join(' / '))));
    return short.length === 1 ? short[0] : null;
}

/** The town a joined-world place is in: the one it was saved in, else the one its name says ("Town / Spot"); null for none. */
export const townOf = (world, place) => (place.parent ? world.find(place.parent) : null)
    ?? (place.name.includes(' / ') ? world.find(place.name.split(' / ')[0]) : null);

/**
 * Whether the part before " / " in `name` is only the name of the region it lies in ("Saltreach / Reed-Weir Crossing", region Saltreach) and no town:
 * no place has it, or one the story made only for such a name (no kind). A spot so named lies in open country, however far from the last one.
 */
export function inRegionOnly(world, name, region, isRegion = () => false) {
    const [head, ...rest] = String(name ?? '').split(' / ');
    if (!rest.length) return false;
    const found = world.find(head);
    if (!found && isRegion(head)) return true;   // (a pack's region by name, whichever region the spot is in)
    // (the spot's own region may have been put right since, spot-region.js: a head already on the map is asked for its own)
    const area = found ? found.region : region;
    return Boolean(keyOf(area)) && keyOf(head) === keyOf(area) && (!found || Boolean(found.storyMade && !found.kind && !found.parent && !found.told));
}

// Each place that lies where its words say → `{ row, anchor, said }`: one of a town told from the town or a ward of it, and one outside told from a
// town's ward, or from a place that itself hangs from one. A place out of town told from a town is not among them (its point is its own), nor one told from a ward that is gone (or goes by
// another name now), nor one a pack has a point for: those stay at their saved point.
function hungSpots(world, atlas) {
    const hung = new Map();
    const outside = [];   // (told from another place out of town: in only if that one hangs)
    for (const row of world.places) {
        const own = row.told && row.atlasId ? atlas?.places?.[row.atlasId] : null;
        if (!own || (own.auto && !row.guessed)) continue;
        const town = townOf(world, row);
        const said = toldAt(row.told);
        const anchor = said ? anchorPlace(world, said.of, town) : null;
        if (!anchor || anchor.id === row.id || !finite(anchor)) continue;
        if (town || townOf(world, anchor)) hung.set(row.id, { row, anchor, said });
        else outside.push({ row, anchor, said });
    }
    for (let found = true; found;) {
        found = false;
        for (const each of outside) if (!hung.has(each.row.id) && hung.has(each.anchor.id)) { hung.set(each.row.id, each); found = true; }
    }
    // (names given anew can close a loop no telling would: its places stay where they were saved)
    for (const id of [...hung.keys()]) {
        const path = [];
        for (let at = id; hung.has(at) && !path.includes(at); at = hung.get(at).anchor.id) {
            path.push(at);
            if (hung.get(at).anchor.id === id) { path.forEach(each => hung.delete(each)); break; }
        }
    }
    return hung;
}

// Each spot of a town that lies by the map's guess alone and whose name tells a side ("North Gate") → `{ up, way }`, and each guessed one under such a spot (`way` null).
function sidedSpots(world) {
    const sided = new Map();
    const rows = world.places.filter(row => row.guessed && !row.told && row.parent && row.parent !== row.id && finite(row));
    for (const row of rows) {
        const up = world.find(row.parent);
        const way = finite(up) ? wayInName(row.name, up.name) : null;
        if (way) sided.set(row.id, { up, way });
    }
    for (const row of rows) if (!sided.has(row.id) && sided.has(row.parent)) sided.set(row.id, { up: world.find(row.parent), way: null });
    return sided;
}

// A frozen world (world.js keeps one per state) → the map settings it was last asked with and its answer.
const followed = new WeakMap();

/**
 * The joined `world` with each spot told from its town or a ward put where its words say from that place's point now (a chain follows too); one told
 * from a ward is marked `toldFrom`: the ward's id. A guessed spot named for a side of its town is put on that side. `map`: the reader's map settings (the scale and which way north is). The same world when there is none.
 */
export function followTold(world, atlas, map) {
    const settings = mapSettings(map);
    const key = [settings.north, settings.east, settings.kmPerUnit, settings.roadFactor].join();
    const kept = followed.get(world);
    if (kept?.key === key) return kept.world;
    const out = follow(world, atlas, settings);
    if (Object.isFrozen(world)) followed.set(world, { key, world: out });
    return out;
}

function follow(world, atlas, map) {
    const hung = hungSpots(world, atlas);
    const sided = sidedSpots(world);
    if (!hung.size && !sided.size) return world;
    const scale = kmScale(world, map) ?? map.kmPerUnit;
    const now = new Map();
    const frozen = row => (Object.isFrozen(world) ? Object.freeze(row) : row);
    const sidedNow = (row, { up, way }) => {
        now.set(row.id, row);   // (parents that name each other: the saved point ends the round)
        const from = rowNow(up);
        const step = { dx: row.x - up.x, dy: row.y - up.y };
        const { dx, dy } = way ? turnedTo(step, way, map) : step;
        now.set(row.id, frozen({ ...row, x: round6(from.x + dx), y: round6(from.y + dy) }));
    };
    const rowNow = row => {
        if (!now.has(row.id) && sided.has(row.id)) sidedNow(row, sided.get(row.id));
        if (!hung.has(row.id)) return now.get(row.id) ?? row;
        if (!now.has(row.id)) {
            const { anchor, said } = hung.get(row.id);
            const from = rowNow(anchor);
            const step = stepOf(said.way, said.km / scale, map);
            const point = { x: round6(from.x + step.dx), y: round6(from.y + step.dy) };
            const same = Math.abs(point.x - row.x) < SAME && Math.abs(point.y - row.y) < SAME;
            const ward = anchor.id !== townOf(world, row)?.id;   // (one told from its town hangs from no ward)
            const moved = same && !ward ? row : { ...row, ...(same ? {} : point), ...(ward ? { toldFrom: anchor.id } : {}) };
            now.set(row.id, frozen(moved));
        }
        return now.get(row.id);
    };
    const places = world.places.map(rowNow);
    const find = ref => { const found = world.find(ref); return found ? now.get(found.id) ?? found : null; };
    const roadsAs = world.roadsAs ?? world;   // (where.js measures the scale by the saved points)
    return Object.isFrozen(world) ? Object.freeze({ ...world, places: Object.freeze(places), find, roadsAs }) : { ...world, places, find, roadsAs };
}
