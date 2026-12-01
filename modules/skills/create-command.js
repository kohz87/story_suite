// The `skills.create` command: character creation. The reader gives the character's name and starting skills (each with a rank and a strain cost);
// the skills are added to the reader's in one write (all or none), and a retry of the same write returns the saved result. Reader only.

import { MAX_NAME, MAX_SKILLS } from './ids.js';
import { cleanText, isRecord } from './shape.js';
import { startingSkills } from './start-skills.js';
import { findSkill, skillsOf } from './state.js';
import { draftSkills } from './draft.js';
import { WRITE_ID, fingerprintOf, idFrom, remember, retryOf } from '../world/writes.js';

const FIELDS = ['write', 'name', 'skills'];

/** `skills.create` as a command handler: → { summary, narrate, data }. */
export function createCharacter(ctx, payload) {
    if (!isRecord(payload)) ctx.fail('INVALID', 'skills.create takes an object.');
    const extra = Object.keys(payload).find(key => !FIELDS.includes(key));
    if (extra) ctx.fail('INVALID', `skills.create does not take "${extra}".`);
    if (ctx.cause !== 'ui' || ctx.caller) ctx.fail('REFUSED', 'Only the reader creates the character.');
    if (!WRITE_ID.test(payload.write ?? '')) ctx.fail('INVALID', 'skills.create needs the id of the write that asks for it.');
    const name = cleanText(payload.name, MAX_NAME + 1);
    if (!name || name.length > MAX_NAME) ctx.fail('INVALID', `A character has a name of 1 to ${MAX_NAME} characters.`);
    if (!Array.isArray(payload.skills)) ctx.fail('INVALID', 'skills is a list.');
    const fingerprint = fingerprintOf('skills.create', payload);
    const slice = draftSkills(ctx);
    const retry = retryOf(slice.writes, payload.write, fingerprint);
    if (retry?.conflict) ctx.fail('CONFLICT', 'That write was already made with another meaning.');
    if (retry?.result) return { summary: '', narrate: false, data: { v2: { key: `skills.create:${payload.write}`, result: retry.result } } };
    const made = new Set();
    const newId = () => {
        let id = idFrom(ctx, 'sk', slice.skills);
        while (made.has(id)) id = idFrom(ctx, 'sk', slice.skills);
        made.add(id);
        return id;
    };
    const { skills, problems } = startingSkills(payload.skills, newId);
    if (problems.length) ctx.fail('INVALID', problems.join(' '));
    const owned = skills.find(row => findSkill(slice, { name: row.name }));
    if (owned) ctx.fail('REFUSED', `The reader already has ${owned.name}.`);
    if (skillsOf(slice).length + skills.length > MAX_SKILLS) ctx.fail('LIMITED', `The reader can keep at most ${MAX_SKILLS} skills.`);
    slice.name = name;
    for (const row of skills) slice.skills[row.id] = row;
    const result = { name, skills: skills.map(row => row.id) };
    remember(slice.writes, payload.write, fingerprint, result);
    return {
        summary: `${name}: ${skills.length} ${skills.length === 1 ? 'skill' : 'skills'} to start with.`,
        narrate: false,
        data: { v2: { key: `skills.create:${payload.write}`, result } },
    };
}
