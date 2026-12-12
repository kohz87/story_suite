// The `skills.rolled` command (rule mark rollTeaches): a check of the reader's for an ordinary skill they do not have adds it at Novice, after the die,
// so the check's own practice counts toward it and the next roll has its bonus. Only the checks module may ask. Never a refusal of the word: a
// refused call would take the whole check with it, so a word that is no skill, a name held already or a full list adds nothing.

import { MAX_SKILLS } from './ids.js';
import { isRecord } from './shape.js';
import { skillRow } from './row.js';
import { findSkill, skillsOf } from './state.js';
import { draftSkills } from './draft.js';
import { ordinaryDescription, ordinaryName } from './ordinary.js';
import { idFrom } from '../world/writes.js';

/** `skills.rolled({ name })` as a command handler: its result is { skill, name } of the new row, or null when nothing was added. */
export function rolledSkill(ctx, payload) {
    if (ctx.caller !== 'checks') ctx.fail('REFUSED', 'A rolled skill comes from a check.');
    if (!isRecord(payload) || typeof payload.name !== 'string') ctx.fail('INVALID', 'skills.rolled takes { name }.');
    const name = ordinaryName(payload.name);
    const slice = draftSkills(ctx);
    if (!name || findSkill(slice, { name }) || skillsOf(slice).length >= MAX_SKILLS) return told(null);
    const id = idFrom(ctx, 'sk', slice.skills);
    slice.skills[id] = skillRow({ id, name, description: ordinaryDescription(name) });
    return told({ skill: id, name });
}

function told(result) {
    return { summary: '', narrate: false, data: { v2: { key: `skills.rolled:${result?.skill ?? 'none'}`, result } } };
}
