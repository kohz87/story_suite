// Character creation's draft (with the RPG off): the name and the starting skills as the reader types them, what stops Create, and the
// `skills.create` payload. A skill row left without a name and a description is not sent. Pure.

import { MAX_SKILLS } from '../../modules/skills/ids.js';

/** An empty skill row. */
export const blankSkill = () => ({ name: '', rank: 'Novice', cost: 'free', description: '' });

/** A new draft: the name (the one given before, else the persona's) and no skills yet. */
export const newPlayDraft = name => ({ name: String(name ?? '').trim(), skills: [] });

const filled = draft => draft.skills.filter(row => row.name.trim() || row.description.trim());
const keyOf = name => String(name ?? '').trim().toLowerCase();

/** → what stops Create, as sentences ([] when nothing does). `owned`: the names of the skills the reader has already. */
export function problemsOfDraft(draft, owned = []) {
  const out = [];
  if (!draft.name.trim()) out.push('Give your character a name.');
  const rows = filled(draft);
  if (rows.some(row => !row.name.trim())) out.push('Every skill needs a name.');
  const seen = new Set(owned.map(keyOf));
  for (const row of rows) {
    const key = keyOf(row.name);
    if (!key) continue;
    if (seen.has(key)) out.push(`${row.name.trim()} is on the list twice.`);
    seen.add(key);
  }
  if (rows.length + owned.length > MAX_SKILLS) out.push(`There are at most ${MAX_SKILLS} skills.`);
  return out;
}

/** The `skills.create` payload of a draft, under the write id `write`. */
export const payloadOf = (draft, write) => ({
  write,
  name: draft.name.trim(),
  skills: filled(draft).map(row => ({ name: row.name.trim(), rank: row.rank, cost: row.cost, description: row.description.trim() })),
});
