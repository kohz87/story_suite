// Whether a road goes straight from one place to the next with no town or outpost beside it, by the map's points (owner, 30 Dec: the narrator put an outpost of another road halfway along one). Pure.

/** What the narrator is told of such a road (owner-approved words). */
export const OPEN_ROAD = 'straight there, no town or outpost on the way';

const BY_LAND = /\b(?:road|trail|path|track|highway)\b/;
const LIVED_IN = /\b(?:settlement|hamlet|village|town|city|capital|outpost|fort|fortress|castle|keep|garrison|port|harbou?r|depot|station|camp)\b/;
// A place this near the straight line, as a part of the road's length, may be on the road.
const BESIDE = 0.06;

const partOf = (place, end) => place.id === end.id || place.parent === end.id || place.name.startsWith(`${end.name} / `);

/** True for a land road of `kind` between two places when both have a point and no known town, fort or camp lies beside the line between them. */
export function openRoad(world, from, to, kind, pointOf) {
    const a = from && pointOf(from);
    const b = to && pointOf(to);
    if (!a || !b || (from.layer || '') !== (to.layer || '') || !BY_LAND.test(String(kind ?? '').toLowerCase())) return false;
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const long = Math.hypot(dx, dy);
    if (!long) return false;
    return !world.places.some(place => {
        if (place.hidden || place.parent || place.name.includes('/') || !LIVED_IN.test(String(place.kind ?? '').toLowerCase()) || (place.layer || '') !== (from.layer || '') || partOf(place, from) || partOf(place, to)) return false;
        const at = pointOf(place);
        if (!at) return false;
        const along = ((at.x - a.x) * dx + (at.y - a.y) * dy) / (long * long);
        return along > 0 && along < 1 && Math.abs((at.x - a.x) * dy - (at.y - a.y) * dx) / long <= BESIDE * long;
    });
}
