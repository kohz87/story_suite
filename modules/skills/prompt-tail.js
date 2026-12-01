// The reader's skills as the narrator is told them each reply (the state's tail), so a check names a skill the reader has and no skill is
// taught twice: the highest ranked first (then the most practised), at most MAX_TOLD, with the strain cost of the ones that have one. Pure.

import { RANK_NAMES } from './ranks.js';
import { skillsOf } from './state.js';
import { standingOf } from './row.js';

/** The most skills one reply's prompt names. */
export const MAX_TOLD = 8;

/** `context.tail(view)` → `{ lines, optional }`: one line, or none before the reader has a skill. */
export function skillsTail(view) {
    const rows = [...skillsOf(view?.state?.domains?.skills)]
        .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
        .slice(0, MAX_TOLD);
    if (!rows.length) return { lines: [], optional: [] };
    const told = rows.map(row => `${row.name} (${RANK_NAMES[standingOf(row).rank]}${row.cost === 'free' ? '' : `, ${row.cost}`})`);
    return { lines: [`Your skills: ${told.join(', ')}.`], optional: [] };
}
