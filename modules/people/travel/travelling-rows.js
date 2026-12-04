// Who is travelling with you (pure): the people rows that carry the story's own mark (`withYou`, never the reader's Follow star),
// are alive, and are not away now. Present people come first, then the rest, each keeping the dossier order of `people.list`.
// `rows`: the `people.list` rows `{ id, name, aliases, present, withYou, lifeState }`; `awayTable`: `tables(state.domains.away).away`.
// Someone away is not travelling until they return (the mark stays); `withAway` keeps them, each marked `away: true`, for callers that tell "away" from "left".

import { keyOf } from '../away/away-text.js';

const isRow = row => row !== null && typeof row === 'object' && typeof row.name === 'string';

// The keys of everyone away now: the table's own keys and the name each open record keeps.
const awayKeysOf = awayTable => new Set(Object.entries(awayTable && typeof awayTable === 'object' ? awayTable : {})
    .flatMap(([key, record]) => [key, keyOf(record?.name)]).filter(Boolean));

/** `[{ id, name, aliases, present }]`: the travelling people, present first (`withAway`: those away too, each with `away: true`). */
export function travellingRows(rows, awayTable, { withAway = false } = {}) {
    const away = awayKeysOf(awayTable);
    const isAway = row => [row.name, ...(Array.isArray(row.aliases) ? row.aliases : [])].some(name => away.has(keyOf(name)));
    const list = (Array.isArray(rows) ? rows : []).filter(isRow).filter(row => row.withYou === true && row.lifeState !== 'deceased')
        .filter(row => withAway || !isAway(row))
        .map(row => ({ id: row.id ?? null, name: row.name, aliases: Array.isArray(row.aliases) ? row.aliases.map(String) : [], present: row.present === true, ...(withAway && isAway(row) ? { away: true } : {}) }));
    return [...list.filter(row => row.present), ...list.filter(row => !row.present)];
}
