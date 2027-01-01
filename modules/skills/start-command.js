// The skills the reader's character has at the story's start, from the greeting's start line: the `skills.start` command and the `chatStart` hook that asks
// for it. The line's problems are told by the scene's hook (scene/start-place.js), not here. Pure.

import { greetingStartOf } from '../../core/start-line.js';
import { draftSkills } from './draft.js';
import { skillsOn } from './feature.js';
import { skillFields } from './fields.js';
import { MAX_SKILLS } from './ids.js';
import { RANK_NAMES } from './ranks.js';
import { keptWords } from './room.js';
import { skillRow } from './row.js';
import { findSkill, skillsOf } from './state.js';
import { idFrom } from '../world/writes.js';

export const START_SKILLS = 'skills.start';
export const START_SKILLS_CLAIM = 'start:skills';

/** `{ skills: [{ name, rank?, desc? }] }` (from the chatStart step only: ctx.chatStart): each is a skill of the reader's from the start; one they have already stays as it is. */
export function startSkills(ctx, payload = {}) {
    if (ctx.chatStart !== true) ctx.fail('REFUSED', 'The skills a story starts you with are set by Story Block from the greeting, before the first reply.');
    if (!Array.isArray(payload?.skills) || !payload.skills.length) ctx.fail('INVALID', 'Starting skills are a list.');
    if (!ctx.claim(START_SKILLS_CLAIM)) ctx.fail('CLAIMED', 'The starting skills were already given from the greeting.');
    const slice = draftSkills(ctx);
    const given = [];
    for (const { name, rank, desc } of payload.skills) {
        const fields = skillFields(ctx, { name, rank: rank ?? RANK_NAMES[0], description: desc ?? '' });
        if (findSkill(slice, { name: fields.name })) continue;
        if (skillsOf(slice).length >= MAX_SKILLS) ctx.fail('LIMITED', `The reader can keep at most ${MAX_SKILLS} skills.`);
        const id = idFrom(ctx, 'sk', slice.skills);
        slice.skills[id] = skillRow({ id, ...fields, cost: 'free', ...keptWords(null, fields.description) });
        given.push(`${fields.name} (${RANK_NAMES[fields.rank]})`);
    }
    return { summary: given.length ? `You start with ${given.join(', ')} (from the greeting).` : 'You have your starting skills already.', data: { given }, narrate: false };
}

/** `chatStart(view, info)`: the greeting's skills, asked for once, while the Skills switch is on. */
export function startSkillsHook(view, info) {
    const skills = skillsOn(view) ? greetingStartOf(view, info)?.skills : undefined;
    if (!skills || Object.hasOwn(view.state?.meta?.claims ?? {}, START_SKILLS_CLAIM)) return undefined;
    return { commands: [{ type: START_SKILLS, payload: { skills } }] };
}
