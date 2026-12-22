// Puts a place where a visit's or the reader's words say it lies ("12 km north of Thousand Sails", "300 m east of Lockhead"): finds the place it is
// told from, checks the distance and saves the point with the words. A place inside a town saves its offset from the town (`off`, map units),
// so it follows the town as every spot does (world.js); one outside saves its point. A point told from a guessed one stays `auto` (guessed).

import { mapSettings } from '../../places.js';
import { keyOf, revOf } from '../domain.js';
import { parentOf } from '../parent.js';
import { kmScale, trustedPoint } from '../where.js';
import { packPlace, worldOf } from '../world.js';
import { stepOf, toldAt } from './told-words.js';

/** The most characters of the words that are kept. */
export const MAX_TOLD = 120;
/** The farthest a place inside a town lies from the town's point, km. */
export const TOWN_KM = 20;

const finite = place => Number.isFinite(place?.x) && Number.isFinite(place?.y);
// (finer than a point's three decimals: a map unit may be 100 km, and the story says metres)
const round6 = value => Math.round(value * 1e6) / 1e6;
const CENTRE = /^(?:the )?(?:(?:town|city|village)(?:'?s)? )?(?:town|city|village|cent(?:re|er))$/i;

// A place's names under its town, as keys: "Thousand Sails / Lockhead" is "lockhead" in Thousand Sails; its other names count, and the town's.
function shortKeys(world, place, town) {
    const names = [place.key ?? keyOf(place.name), ...(place.aliases ?? []).map(keyOf)];
    const heads = [town.key ?? keyOf(town.name), ...(town.aliases ?? []).map(keyOf)].map(head => `${head} / `);
    const cut = names.map(name => heads.filter(head => name.startsWith(head)).map(head => name.slice(head.length))[0]).filter(Boolean);
    if (place.parent !== town.id) return cut.length ? [...cut, ...names] : [];
    const part = parentOf(place.name, world);
    return [...cut, ...names, ...(part?.parent?.id === town.id ? [keyOf(part.part)] : [])];
}

// The place `text` names for a place in `town` (null: outside any): the town's own spots by their short name first, then a full name, then the
// town by a word for it ("the town", "the centre"); outside, a spot's short name when only one place has it. Never a pack's hidden place.
function anchorPlace(world, text, town) {
    const named = String(text).replace(/['’]s cent(?:re|er)$/i, '');
    const keys = [...new Set([named, named.replace(/^the\s+/i, '')].map(keyOf))].filter(Boolean);
    const seen = world.places.filter(place => !place.hidden);
    const inTown = town ? seen.find(place => place.id !== town.id && shortKeys(world, place, town).some(key => keys.includes(key))) : null;
    if (inTown) return inTown;
    const full = keys.map(key => world.find(key)).find(place => place && !place.hidden);
    if (full) return full;
    if (town) return CENTRE.test(String(text).trim()) ? town : null;
    const short = seen.filter(place => place.name.includes(' / ') && keys.includes(keyOf(place.name.split(' / ').slice(1).join(' / '))));
    return short.length === 1 ? short[0] : null;
}

const townOf = (world, place) => (place.parent ? world.find(place.parent) : null)
    ?? (place.name.includes(' / ') ? world.find(place.name.split(' / ')[0]) : null);

// Whether `place` lies where it does because of the place `id`: told from it, or inside it, however many steps back.
function leansOn(world, place, id, seen = new Set()) {
    if (!place || seen.has(place.id)) return false;
    if (place.id === id) return true;
    seen.add(place.id);
    const town = townOf(world, place);
    const said = toldAt(place.told);
    return leansOn(world, town, id, seen) || (Boolean(said) && leansOn(world, anchorPlace(world, said.of, town), id, seen));
}

/**
 * Puts the atlas place `place` (a draft) where `words` say; returns '' when it did, else why not, in plain words (nothing is changed then).
 * `reader`: the reader said it, so the point is known whatever it was told from; the story's is known only when the anchor's is.
 */
export function tellPlace(ctx, atlas, pack, place, words, { reader = false } = {}) {
    const text = String(words ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_TOLD);
    const said = toldAt(text);
    if (!said) return `"${text}" cannot be read as where a place lies: write it like 300 m east of Lockhead, or 12 km north of Thousand Sails.`;
    const map = mapSettings(typeof ctx?.settings === 'function' ? ctx.settings()?.map : undefined);
    const world = worldOf(atlas, pack);
    const self = world.find(place.id);
    const town = townOf(world, self);
    const from = anchorPlace(world, said.of, town);
    if (!from) return `There is no place called "${said.of}" on the map.`;
    if (from.id === self.id) return `${self.name} cannot be told from itself.`;
    if (leansOn(world, from, self.id)) return `${from.name} is itself told from ${self.name}: tell where one of them lies from another place.`;
    if (!finite(from)) return `${from.name} has no point on the map yet.`;
    const saved = place.parent ? town : null;
    if (saved && !finite(saved)) return `${saved.name} has no point on the map yet.`;
    const scale = kmScale(world, map) ?? map.kmPerUnit;
    const step = stepOf(said.way, said.km / scale, map);
    const point = { x: from.x + step.dx, y: from.y + step.dy };
    if (town && finite(town)) {
        const far = Math.hypot(point.x - town.x, point.y - town.y) * scale;
        if (far > TOWN_KM + 1e-6) return `That is ${Math.round(far)} km from ${town.name}: a place in the town lies at most ${TOWN_KM} km from it.`;
    }
    const packHas = name => finite(packPlace(pack, name));
    const vouched = entry => !entry.guessed && Boolean(trustedPoint(entry, { atlas, world, packHas }));
    // (inside a town it is the way from the town that counts: the town itself, or a known spot of it, whatever the town's own point is worth)
    const near = saved && (from.id === saved.id || (townOf(world, from)?.id === saved.id && !from.guessed));
    const known = reader || near || (vouched(from) && (!saved || vouched(saved)));
    Object.assign(place, { x: round6(point.x), y: round6(point.y), told: text });
    if (saved) place.off = { dx: round6(point.x - saved.x), dy: round6(point.y - saved.y) };
    else delete place.off;
    if (known) delete place.auto;
    else place.auto = true;
    place.rev = revOf(ctx);
    return '';
}
