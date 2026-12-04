// What importing skills would do to the ones the reader has: the same name (any case) is an update of the fields that differ, a new name is added,
// an identical one is left. → the preview lines for the reader and the `skills.apply` entries that carry it out (only changed fields on an
// update, so a rank or practice that did not change is not pinned). Pure.

import { MAX_SKILLS } from './ids.js';

const FIELDS = [['rank', 'rank'], ['progress', 'practice'], ['cost', 'strain cost'], ['description', 'description']];

/** `merge(current, incoming)`: `current` the You tab's skill views, `incoming` parseSkills' skills. → { adds: [name], updates: [{ name, changes: [word] }], same: [name], entries, problems }. */
export function mergeSkills(current, incoming) {
    const have = new Map((Array.isArray(current) ? current : []).map(skill => [skill.name.toLowerCase(), skill]));
    const out = { adds: [], updates: [], same: [], entries: [], problems: [] };
    for (const skill of incoming) {
        const known = have.get(skill.name.toLowerCase());
        if (!known) { out.adds.push(skill.name); out.entries.push({ ...skill }); continue; }
        const changed = FIELDS.filter(([key]) => skill[key] !== (known[key] ?? (key === 'description' ? '' : undefined)));
        if (!changed.length) { out.same.push(known.name); continue; }
        out.updates.push({ name: known.name, changes: changed.map(([, word]) => word) });
        out.entries.push({ id: known.id, ...Object.fromEntries(changed.map(([key]) => [key, skill[key]])) });
    }
    if (have.size + out.adds.length > MAX_SKILLS) out.problems.push(`That would be more than ${MAX_SKILLS} skills; nothing is applied.`);
    return out;
}
