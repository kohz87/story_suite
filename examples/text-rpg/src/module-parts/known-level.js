// The level the world already gives a person who joins as a companion: their NPC State dossier's, else their world pack cast entry's.
// Only for a reply with the core rule mark `companionKnownLevel`; a reply with no mark joins at the level the narrator's line says.
// Both are read through queries: `people.list` / `people.dossier` answer from the stored people slice alone (never `npc.dossier`, which reads
// NPC State's live runtime), and the level chosen is kept on the member, so a rebuild reads no query.

import { askKnown, tiersOf } from './person-lookup.js';

const levelIn = entry => (Number.isInteger(entry?.level) && entry.level >= 1 ? entry.level : null);

// One tier's answer: { found } when nobody in it is called so; else the one level they agree on (null: no level, or namesakes who differ).
function tierLevel(rows, levelFrom) {
    if (!rows.length) return { found: false, level: null };
    const levels = [...new Set(rows.map(levelFrom).filter(level => level !== null))];
    return { found: true, level: levels.length === 1 ? levels[0] : null };
}

/**
 * The known level of the person `name`, or null: the narrator's level is then used. Own names first (the dossier's, then the pack's), and only
 * when nobody is called so, an alias (the dossier's, then the pack's): a name that is someone's own never borrows another person's level through
 * an alias. The first tier that has anyone answers, a level or nothing (a dossier with no level still lets the pack's entry of the same name answer).
 */
export function knownLevel(ctx, name) {
    if (ctx.carrier?.rules?.includes('companionKnownLevel') !== true) return null;
    const query = (what, args) => ctx.query(what, args);
    const fromDossier = row => levelIn(askKnown(query, 'people.dossier', { id: row.id }));
    for (const { people, cast } of tiersOf(query, name)) {
        const answers = [tierLevel(people, fromDossier), tierLevel(cast, levelIn)];
        if (!answers.some(answer => answer.found)) continue;
        return answers.find(answer => answer.level !== null)?.level ?? null;
    }
    return null;
}
