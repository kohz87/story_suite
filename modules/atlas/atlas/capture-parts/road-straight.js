// How far a distance told "as travelled" is in a straight line: a road winds, and the map measures as the crow flies. Pure.

import { stepOf } from './told-words.js';

const finite = place => Number.isFinite(place?.x) && Number.isFinite(place?.y);
// (a road counts as leading that way within some 45 degrees of it)
const SAME_WAY = Math.SQRT1_2 - 1e-9;

/**
 * The straight km of `km` on the road from the joined-world place `from` the `way` (a compass key): by the pack's own road leading that way at least that far
 * ("29 km west of Bluewatch Village" on its 70 km road to Auvoth, 48 km off, is 19.9), else by the map's road factor. `scale`: km per map unit.
 */
export function straightKm(world, from, { km, way }, { scale, map }) {
    const step = stepOf(way, 1, map);
    let best = null;
    for (const route of finite(from) && step ? world.routes ?? [] : []) {
        const other = route.from === from.id ? world.find(route.to) : route.to === from.id ? world.find(route.from) : null;
        const road = Number(route.km);
        if (!finite(other) || !(road >= km)) continue;
        const dx = other.x - from.x, dy = other.y - from.y, far = Math.hypot(dx, dy);
        const toward = far > 0 ? (dx * step.dx + dy * step.dy) / far : 0;
        const straight = far * scale;
        if (toward < SAME_WAY || straight <= 0 || straight > road) continue;
        if (!best || toward > best.toward) best = { toward, factor: road / straight };
    }
    return Math.round((km / (best?.factor ?? (map.roadFactor > 0 ? map.roadFactor : 1))) * 10) / 10;
}
