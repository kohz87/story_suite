// Character creation's skills (the data side; the wizard screen is step b's): the skills the reader wrote or the narrator offered, each
// with a starting rank (Novice when none) and a strain cost (free when none). Names are unique and the list is at most MAX_SKILLS long.
// Pure: `newId` gives each row its id (from the command's seed). → { skills: [row], problems: [text] }.

import { MAX_SKILLS } from './ids.js';
import { rankIndexOf } from './ranks.js';
import { cleanText } from './shape.js';
import { costOf } from './strain.js';
import { skillRow } from './row.js';
import { MAX_NAME } from './ids.js';

/** The starting skills from `entries` ([{ name, rank?, cost?, description? }]): rows, and a note for each entry that is left out. */
export function startingSkills(entries, newId) {
    const skills = [];
    const problems = [];
    const seen = new Set();
    for (const entry of Array.isArray(entries) ? entries : []) {
        const name = cleanText(entry?.name, MAX_NAME + 1);
        if (!name || name.length > MAX_NAME) {
            problems.push('A skill needs a name of 1 to 40 characters; not used.');
            continue;
        }
        if (seen.has(name.toLowerCase())) {
            problems.push(`${name} is named twice; the first is kept.`);
            continue;
        }
        if (skills.length >= MAX_SKILLS) {
            problems.push(`There are at most ${MAX_SKILLS} skills; ${name} is not used.`);
            continue;
        }
        const rank = entry.rank === undefined ? 0 : rankIndexOf(entry.rank);
        const cost = entry.cost === undefined ? 'free' : costOf(entry.cost);
        if (rank === null || cost === null) {
            problems.push(`${name}: the rank or the strain cost does not read; not used.`);
            continue;
        }
        seen.add(name.toLowerCase());
        skills.push(skillRow({ id: newId(), name, description: entry.description ?? '', cost, rank }));
    }
    return { skills, problems };
}
