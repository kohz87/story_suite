// Who is travelling with you (pure): the people rows that are followed (the Follow star, `followed`, is the mark "travelling with you"),
// alive, and not away now. Present people come first, then the rest, each keeping the dossier order of `people.list`.
// `rows`: the `people.list` rows `{ id, name, aliases, present, followed, lifeState }`; `awayTable`: `tables(state.domains.away).away`.
// A followed person who is away is not travelling (they are on the Elsewhere list until they return).

import { keyOf } from '../away/away-text.js';

const isRow = row => row !== null && typeof row === 'object' && typeof row.name === 'string';

// The keys of everyone away now: the table's own keys and the name each open record keeps.
const awayKeysOf = awayTable => new Set(Object.entries(awayTable && typeof awayTable === 'object' ? awayTable : {})
    .flatMap(([key, record]) => [key, keyOf(record?.name)]).filter(Boolean));

/** `[{ id, name, aliases, present }]`: the travelling people, present first. */
export function travellingRows(rows, awayTable) {
    const away = awayKeysOf(awayTable);
    const list = (Array.isArray(rows) ? rows : []).filter(isRow).filter(row => row.followed === true && row.lifeState !== 'deceased')
        .filter(row => ![row.name, ...(Array.isArray(row.aliases) ? row.aliases : [])].some(name => away.has(keyOf(name))))
        .map(row => ({ id: row.id ?? null, name: row.name, aliases: Array.isArray(row.aliases) ? row.aliases.map(String) : [], present: row.present === true }));
    return [...list.filter(row => row.present), ...list.filter(row => !row.present)];
}
