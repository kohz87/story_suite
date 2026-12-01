// What the narrator is told about skills and condition each reply (the state's tail). The reader's skills, so a check names a skill the reader has
// and no skill is taught twice: the highest ranked first (then the most practised), at most MAX_TOLD, with the strain cost of the ones that have
// one. Then who is hurt or worn (condition-tail-people.js). Pure.

import { RANK_NAMES } from './ranks.js';
import { skillsOf } from './state.js';
import { standingOf } from './row.js';
import { peopleConditionLine } from './condition-tail-people.js';

/** The most skills one reply's prompt names. */
export const MAX_TOLD = 8;

/** `context.tail(view)` → `{ lines, optional }`: the skills line (none before the reader has a skill), then the condition line (none when all are well). */
export function skillsTail(view) {
    const rows = [...skillsOf(view?.state?.domains?.skills)]
        .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
        .slice(0, MAX_TOLD);
    const told = rows.map(row => `${row.name} (${RANK_NAMES[standingOf(row).rank]}${row.cost === 'free' ? '' : `, ${row.cost}`})`);
    const lines = [rows.length ? `Your skills: ${told.join(', ')}.` : '', peopleConditionLine(view)].filter(Boolean);
    return { lines, optional: [] };
}
