// The names that mean a person the story knows, so that "Oren frowned" is not the village of Oren (named-places.js). Pure.

const wordsOf = text => String(text ?? '').match(/[\p{L}\p{N}]+/gu) ?? [];

/**
 * Everyone NPC State holds (`people.list`), as a Set of names in named-places.js's own form (the words, case kept, one space between): each name and other
 * name whole, and its first and last word before a comma, a bracket or "of", "from" ("Oren" and "Vask" for "Oren Vask of Shorn"). Not the first word of a name that
 * goes on with the person's role ("Shorn Corporal", a corporal). Null when there is nobody.
 */
export function peopleNames(query) {
    let rows = null;
    try { rows = typeof query === 'function' ? query('people.list', {}) : null; } catch { rows = null; }
    const names = new Set();
    for (const row of Array.isArray(rows) ? rows : []) {
        const role = new Set(wordsOf(row?.role).map(word => word.toLowerCase()));
        for (const label of [row?.name, ...(Array.isArray(row?.aliases) ? row.aliases : [])]) {
            const words = wordsOf(String(label ?? '').split(/[,(]|\s(?:of|from|in|at)\s/u)[0]);
            if (!words.length) continue;
            names.add(wordsOf(label).join(' ')).add(words.join(' ')).add(words.at(-1));
            if (!words.slice(1).some(word => role.has(word.toLowerCase()))) names.add(words[0]);
        }
    }
    return names.size ? names : null;
}
