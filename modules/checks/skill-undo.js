// What one roll did beyond its row, measured around its practice and Strain (skill-use.js): the practice points it added to the skill and
// the strain and wound steps that really landed. Kept on a numbered pre-roll's row so `- check <number> — not reached` can take them back.

import { ask } from './ask.js';
import { NEXT } from '../skills/progress.js';

/** The roller's skill points and condition now: { points, strain, wounds }. `row` is the skill used, or null. */
export function marksOf(ctx, person, row) {
    const skill = !person && row ? ask(ctx, 'skills.skill', { name: row.name }).value : null;
    const view = (person ? ask(ctx, 'people.condition', { id: person.key }) : ask(ctx, 'skills.condition', {})).value;
    return { points: skill ? skill.rank * NEXT + skill.progress : 0, strain: view?.strain?.stage ?? 0, wounds: view?.wounds?.stage ?? 0 };
}

/** → { person?, skill?, points?, strain?, wounds? } of what changed since `before` (`gained`: a companion's counted practice), or null for nothing. */
export function undoOf(ctx, person, row, before, gained) {
    const now = marksOf(ctx, person, row);
    // (a companion's practice is a count of its own; the reader's is the skill's points, which stop at Legend)
    const moved = { points: person ? gained : now.points - before.points, strain: now.strain - before.strain, wounds: now.wounds - before.wounds };
    const kept = Object.fromEntries(Object.entries(moved).filter(([, value]) => value > 0));
    if (!Object.keys(kept).length) return null;
    return { ...(person ? { person: person.key } : {}), ...(kept.points ? { skill: person ? row.name : row.id } : {}), ...kept };
}
