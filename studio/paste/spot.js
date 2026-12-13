// The job: where a pasted new place goes on the map when the writer gives no numbers: near another place, or by the middle of its region's places,
// never on top of one that is there. Pure.

const START = 10; // map units between two places on a map that has too few to tell
const finite = value => typeof value === 'number' && Number.isFinite(value);
const layerOf = place => String(place?.layer ?? '');

// The middle distance from a place to its nearest neighbour: how close together this map's places lie.
function spacing(points) {
    const sample = points.slice(0, 200);
    const near = sample.map(a => Math.min(...points.filter(b => b !== a).map(b => Math.hypot(a.x - b.x, a.y - b.y)).filter(d => d > 0))).filter(Number.isFinite).sort((a, b) => a - b);
    return near.length ? near[Math.floor(near.length / 2)] : START;
}

/**
 * A finder for one map (`places`: the pack's). `at(x, y)` takes a spot given in numbers; `near(place)` gives a free spot beside a place; `within(regionId)`
 * a free spot by the middle of the region's places, or beside the map when it has none (`edge: true`). Each gives `{ x, y, layer }` and takes it,
 * so the next one lands elsewhere.
 */
export function spotFinder(places) {
    const all = places.filter(place => finite(place?.x) && finite(place?.y)).map(place => ({ x: place.x, y: place.y, layer: layerOf(place), region: place.region }));
    const on = layer => all.filter(place => place.layer === layer);
    const take = (x, y, layer, region) => { all.push({ x, y, layer, region }); return { x, y, layer }; };

    function free(x, y, layer, region) {
        const there = on(layer);
        const gap = spacing(there) / 2;
        const round = value => (gap >= 2 ? Math.round(value) : Math.round(value * 100) / 100);
        let spot = { x: round(x), y: round(y) };
        // Out from the middle in a spiral (the golden angle, so no two steps line up) until no place is within half the usual distance.
        for (let step = 1; step < 4000 && there.some(place => Math.hypot(place.x - spot.x, place.y - spot.y) < gap); step++) {
            const r = gap * 0.8 * Math.sqrt(step), turn = step * 2.399963;
            spot = { x: round(x + r * Math.cos(turn)), y: round(y + r * Math.sin(turn)) };
        }
        return take(spot.x, spot.y, layer, region);
    }

    return {
        at: (x, y, region) => take(x, y, '', region),
        near: (place, region) => free(place.x, place.y, layerOf(place), region),
        within(region) {
            const mine = all.filter(place => place.region === region);
            if (!mine.length) {
                const main = on('');
                if (!main.length) return { ...free(0, 0, '', region), edge: true };
                const ys = main.map(place => place.y);
                return { ...free(Math.max(...main.map(place => place.x)) + spacing(main) * 2, (Math.min(...ys) + Math.max(...ys)) / 2, '', region), edge: true };
            }
            // The layer most of them are on (a region may have a place or two underground).
            const layers = [...new Set(mine.map(place => place.layer))].sort((a, b) => mine.filter(place => place.layer === b).length - mine.filter(place => place.layer === a).length);
            const group = mine.filter(place => place.layer === layers[0]);
            const mean = axis => group.reduce((sum, place) => sum + place[axis], 0) / group.length;
            return free(mean('x'), mean('y'), layers[0], region);
        },
    };
}
