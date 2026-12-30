// Puts a place where a visit's or the reader's words say it lies ("12 km north of Thousand Sails", "300 m east of Lockhead"): finds the place it is
// told from, checks the distance and saves the point with the words. A place inside a town saves its offset from the town (`off`, map units),
// so it follows the town as every spot does (world.js); one outside saves its point. A point told from a guessed one stays `auto` (guessed).

import { mapSettings } from '../../places.js';
import { revOf } from '../domain.js';
import { anchorPlace, townOf } from '../told-from.js';
import { kmScale, trustedPoint } from '../where.js';
import { packPlace, worldOf } from '../world.js';
import { straightKm } from './road-straight.js';
import { inMetric, lessTown, toldDistance } from './told-distance.js';
import { stepOf, toldAt, wayOf } from './told-words.js';

/** The most characters of the words that are kept. */
export const MAX_TOLD = 120;
/** The farthest a place inside a town lies from the town's point, km. */
export const TOWN_KM = 20;

// (a spot in a town told from outside it: farther than this from the town's point, the words are about the town)
const SPOT_KM = 3;

const finite = place => Number.isFinite(place?.x) && Number.isFinite(place?.y);
// (finer than a point's three decimals: a map unit may be 100 km, and the story says metres)
const round6 = value => Math.round(value * 1e6) / 1e6;

// The words as they are kept and shown: without "about", or a full stop that is no part of the name.
export function plainWords(text, from) {
    const plain = toldDistance(text)?.plain ?? lessTown(text);
    return [from.name, ...(from.aliases ?? [])].some(name => name.endsWith('.')) ? plain : plain.replace(/\s*\.$/, '');
}

// Whether `place` lies where it does because of the place `id`: told from it, or inside it, however many steps back.
function leansOn(world, place, id, seen = new Set()) {
    if (!place || seen.has(place.id)) return false;
    if (place.id === id) return true;
    seen.add(place.id);
    const town = townOf(world, place);
    const said = toldAt(place.told);
    return leansOn(world, town, id, seen) || (Boolean(said) && leansOn(world, anchorPlace(world, said.of, town), id, seen));
}

// "north side of the square" in a town, with no distance: a short way that way, km.
const SIDE_KM = 0.15;
const SIDE = /^(?:on\s+|at\s+)?(?:the\s+)?(\S+(?:\s\S+)?)\s+(?:side|end|edge|corner|part|quarter)\s+of\s+(\S.*)$/i;
function sideOf(text) {
    const match = lessTown(text).match(SIDE);
    const way = match ? wayOf(match[1].replace(/ern$/i, '')) : null;
    return way ? { km: SIDE_KM, way, of: match[2].trim() } : null;
}

/**
 * Puts the atlas place `place` (a draft) where `words` say; returns '' when it did, else why not, in plain words (nothing is changed then).
 * `reader`: the reader said it, so the point is known whatever it was told from; the story's is known only when the anchor's is. In a town the story may also
 * tell it from a thing the map has not ("150 m north of the top lock") or say only its side: it is put that way from the town's point, as a guess, with its words.
 * `road` (30 Dec): the story's km are as travelled, so a place told from another one out of its town is put as far as they are in a straight line; and a spot in a
 * town whose words, told from elsewhere, lead away from the town is refused (they tell where the town is).
 */
export function tellPlace(ctx, atlas, pack, place, words, { reader = false, open = false, road = false } = {}) {
    let text = (reader ? inMetric(words) : String(words ?? '')).replace(/\s+/g, ' ').trim().slice(0, MAX_TOLD);
    const within = open ? null : place.parent;   // (`open`: its "town" is only its region, told-from.js inRegionOnly: it gets a point of its own)
    const side = !reader && within ? sideOf(text) : null;
    let said = toldAt(text) ?? side;
    if (!said) return `"${text}" cannot be read as where a place lies: write it like 300 m east of Lockhead, or 12 km north of Thousand Sails.`;
    const map = mapSettings(typeof ctx?.settings === 'function' ? ctx.settings()?.map : undefined);
    // (with each spot where it is now: one told from a ward that was moved since lies by that ward)
    const world = worldOf(atlas, pack, map);
    const self = world.find(place.id);
    const town = open ? null : townOf(world, self);
    const named = anchorPlace(world, said.of, town);
    const from = named ?? (!reader && within ? town : null);
    if (!from) return `There is no place called "${said.of.replace(/\s*\.$/, '')}" on the map.`;
    if (from.id === self.id) return `${self.name} cannot be told from itself.`;
    if (leansOn(world, from, self.id)) return `${from.name} is itself told from ${self.name}: tell where one of them lies from another place.`;
    if (!finite(from)) return `${from.name} has no point on the map yet.`;
    const saved = within ? town : null;
    if (saved && !finite(saved)) return `${saved.name} has no point on the map yet.`;
    const scale = kmScale(world, map) ?? map.kmPerUnit;
    const away = road && !side && Boolean(named) && !(town && (from.id === town.id || townOf(world, from)?.id === town.id));
    if (away && toldDistance(text)?.inKm) {
        const km = straightKm(world, from, said, { scale, map });
        text = lessTown(text).replace(/^(?:about\s+|~\s*)?[\d,.]+/i, String(km));
        said = { ...said, km };
    }
    const step = stepOf(said.way, said.km / scale, map);
    const point = { x: from.x + step.dx, y: from.y + step.dy };
    if (town && finite(town)) {
        const far = Math.hypot(point.x - town.x, point.y - town.y) * scale;
        if (away && far > SPOT_KM) return `Those words tell where ${town.name} lies, not a spot in it.`;
        if (far > TOWN_KM + 1e-6) return `That is ${Math.round(far)} km from ${town.name}: a place in the town lies at most ${TOWN_KM} km from it.`;
    }
    const packHas = name => finite(packPlace(pack, name));
    const vouched = entry => !entry.guessed && Boolean(trustedPoint(entry, { atlas, world, packHas }));
    // (inside a town it is the way from the town that counts: the town itself, or a known spot of it, whatever the town's own point is worth)
    const near = saved && (from.id === saved.id || (townOf(world, from)?.id === saved.id && !from.guessed));
    const known = reader || (Boolean(named) && !side && (near || (vouched(from) && (!saved || vouched(saved)))));
    Object.assign(place, { x: round6(point.x), y: round6(point.y), told: plainWords(text, from) });
    if (saved) place.off = { dx: round6(point.x - saved.x), dy: round6(point.y - saved.y) };
    else delete place.off;
    if (open) delete place.parent;
    if (known) delete place.auto;
    else place.auto = true;
    place.rev = revOf(ctx);
    return '';
}
