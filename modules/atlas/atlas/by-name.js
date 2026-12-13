// Finding the place a name says it lies in: itself, or the town or district its own name gives.

// The names of what a place's own name says it lies in, nearest first: "A / B / C" (or "·", "—", "|") in "A / B" then "A", "X (Y)" in X, "X in Y" in Y.
// Stricter than the map's parentOf: "Highmark Road Camp" and "Wilds north of Bluewatch" only point at a town, so they are not told as it.
function outerNames(name) {
    const parts = name.split(/\s+[/·|—–]\s+/).map(part => part.trim()).filter(Boolean);
    const out = parts.slice(1).map((_, i) => parts.slice(0, parts.length - 1 - i).join(' / '));
    if (parts.length > 1) out.push(parts.at(-1));
    const paren = name.match(/^(.+?)\s*\(([^()]+)\)$/);
    if (paren) out.push(paren[1], paren[2]);
    const joined = name.match(/\s(?:in|at)\s+(.+)$/i);
    if (joined) out.push(joined[1]);
    return out;
}

// The place a name stands for, with or without its "The" and whatever divides its parts.
const finder = world => name => world.find(name) ?? world.find(name.replace(/^the\s+/i, '')) ?? world.find(name.replace(/\s+[·|—–]\s+/g, ' / '));

/** `{ own, outer }`: the place called `here` (or null), and the shown places its name says it lies in, nearest first, without itself. */
export function placesByName(world, here) {
    const raw = String(here ?? '').trim();
    if (!raw) return { own: null, outer: [] };
    const find = finder(world);
    const own = find(raw) ?? null;
    return { own, outer: outerNames(raw).map(find).filter(place => place && !place.hidden && place.id !== own?.id) };
}

/** The nearest place `fits` takes: the one called `here`, else the nearest shown one its name says it lies in ("Pale Market Inn in Auvoth" gives Auvoth), or null. */
export function nearestByName(world, here, fits) {
    const { own, outer } = placesByName(world, here);
    return own && fits(own) ? own : outer.find(fits) ?? null;
}
