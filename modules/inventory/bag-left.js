// The Bag's "Left at <place>" group (B2, bag-engine item 2): the items left at each place, the places in name order and the items in
// list order. Pure over the rows (`place` on each, from the stack).

const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** `[{ place, items: [bagRow] }]` for every row with a `place`, the rows as bagRow gives them. */
export function leftGroups(rows, rowOf) {
    const places = new Map();
    for (const row of rows) {
        if (typeof row.place !== 'string' || !row.place) continue;
        if (!places.has(row.place)) places.set(row.place, []);
        places.get(row.place).push(rowOf(row));
    }
    return [...places.keys()].sort(byText).map(place => ({ place, items: places.get(place) }));
}
