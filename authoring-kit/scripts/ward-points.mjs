// The checker's note on the wards ("Thousand Sails / Hulkrow") that lie on their town's own point, so the map can give them no direction.
import { SB_V2 } from './sb-root.mjs';

const { PLACE_CLASSES } = await import(new URL('packs/limits.js', SB_V2));
const { classOfKind } = await import(new URL('packs/validate/world-pack-parts/kinds.js', SB_V2));

const NAMED = 4;   // wards the note names
const NO_TOWN = ['site', 'none'];   // the parts of a dungeon are layers under one entrance, not wards

/** One line for a checked pack's `content`, or '' when each ward has a point of its own. */
export function wardNote({ places = [], placeKinds = null } = {}) {
    const byName = new Map(places.map(place => [place.name, place]));
    const same = places.filter(place => {
        const cut = place.name.lastIndexOf(' / ');
        const town = cut > 0 ? byName.get(place.name.slice(0, cut)) : null;
        const kind = town ? classOfKind(town.kind, placeKinds, PLACE_CLASSES) : null;
        return kind !== null && !NO_TOWN.includes(kind) && town.x === place.x && town.y === place.y;
    });
    if (!same.length) return '';
    const more = same.length > NAMED ? ` and ${same.length - NAMED} more` : '';
    return `${same.length === 1 ? '1 ward lies' : `${same.length} wards lie`} on the town's own point, so no direction or distance can be told: ${same.slice(0, NAMED).map(place => `"${place.name}"`).join(', ')}${more}. Give each its own x and y (a fraction of a map unit is fine).`;
}
