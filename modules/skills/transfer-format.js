// How a character's skills leave the game: a small .json file (name, rank, practice, description, strain cost) and a text with one skill per line,
// "Archery — Expert 62/100 — straining — bow and sling". Pure. The reader of both is transfer-parse.js.

/** The skills of `skills` (the You tab's skill views) as the file's rows. */
function rowsOf(skills) {
    return (Array.isArray(skills) ? skills : []).map(skill => ({
        name: skill.name, rank: skill.rank, progress: skill.progress ?? 0, description: skill.description ?? '', cost: skill.cost ?? 'free',
    }));
}

/** The .json file's text: `{ "story-suite": "skills", "version": 1, "skills": [...] }`. */
export function skillsToJson(skills) {
    return `${JSON.stringify({ 'story-suite': 'skills', version: 1, skills: rowsOf(skills) }, null, 2)}\n`;
}

/** One skill's line: name — Rank n/100 — cost — description (the description is left off when there is none). */
export function skillLine(skill) {
    const parts = [skill.name, `${skill.rank} ${skill.progress ?? 0}/100`, skill.cost ?? 'free'];
    if (skill.description) parts.push(skill.description);
    return parts.join(' — ');
}

/** Every skill's line, one per line. */
export function skillsToText(skills) {
    return (Array.isArray(skills) ? skills : []).map(skillLine).join('\n');
}
