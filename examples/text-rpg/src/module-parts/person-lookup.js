// Finds who a name means among the NPC State people and the world packs' cast entries: own names first, then aliases (rows only; each caller says what it takes from them).

const keyOf = text => String(text ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();

/** A query's answer, or null: a query nobody answers refuses the command unless caught, so with no NPC State or no packs, nobody is known. */
export const askKnown = (query, name, args) => { try { return query(name, args) ?? null; } catch { return null; } };

// The rows called `key`, then those with it as an alias.
function called(rows, key) {
    const list = (Array.isArray(rows) ? rows : []).filter(Boolean);
    return [
        list.filter(row => keyOf(row.name) === key),
        list.filter(row => Array.isArray(row.aliases) && row.aliases.some(alias => keyOf(alias) === key)),
    ];
}

/** `[{ people, cast }, { people, cast }]` for `name`: those whose own name it is, then those with it as an alias. A caller stops at the first tier that has anyone. */
export function tiersOf(query, name) {
    const key = keyOf(name);
    if (!key) return [];
    const people = called(askKnown(query, 'people.list', {}), key), cast = called(askKnown(query, 'packs.content', { kind: 'cast' }), key);
    return [0, 1].map(at => ({ people: people[at], cast: cast[at] }));
}
