// The `skills.reword` command: a skill's name or description, changed by the story's `~ skill` line (reword-line.js, which checks that the reader asked).
// The same skill: its id, rank, practice and cost stay, and it answers to its old name (former.js). Refused for a name another skill has. The reader's own Edit writes skills.apply.

import { SKILL_ID } from './ids.js';
import { isRecord } from './shape.js';
import { skillFields } from './fields.js';
import { findSkill } from './state.js';
import { draftSkills } from './draft.js';
import { formerNames } from './former.js';
import { keptWords } from './room.js';

const FIELDS = ['skill', 'name', 'description'];

/** `skills.reword` { skill: id, name?, description? } as a command handler: → { summary, narrate, data }. */
export function rewordSkill(ctx, payload) {
    if (!isRecord(payload) || !SKILL_ID.test(payload.skill ?? '')) ctx.fail('INVALID', 'skills.reword takes { skill: id, name?, description? }.');
    const extra = Object.keys(payload).find(key => !FIELDS.includes(key));
    if (extra) ctx.fail('INVALID', `skills.reword does not take "${extra}".`);
    if (ctx.cause === 'ui') ctx.fail('REFUSED', 'The reader changes a skill under Edit.');
    const { name, description } = skillFields(ctx, payload);
    const slice = draftSkills(ctx);
    const row = findSkill(slice, { id: payload.skill });
    if (!row) ctx.fail('NOT_FOUND', 'That skill is not there.');
    const other = name === undefined ? null : findSkill(slice, { name });
    if (other && other.id !== row.id) ctx.fail('REFUSED', `The reader already has ${other.name}.`);
    const from = row.name;
    const old = row.description;
    const renamed = name !== undefined && name !== from;
    const reworded = description !== undefined && description !== row.description;
    if (renamed) {
        const was = formerNames(row, name);
        row.name = name;
        if (was.length) row.was = was;
        else delete row.was;
    }
    if (reworded) {
        // (rule mark skillRoom, a story's line only: words that no longer say what the skill's container holds leave it the last number read)
        if (ctx.cause !== 'story' || ctx.carrier?.rules?.includes('skillRoom') === true) {
            Object.assign(row, keptWords(row, description));
            // (what a skill made before this rule said first stays when the reply that kept it is deleted)
            ctx.bring?.('skills', `/skills/${row.id}/first`);
        } else {
            // (an older reply keeps nothing: the words it gives are all the skill says)
            delete row.said;
            delete row.first;
        }
        row.description = description;
    }
    const result = { skill: row.id, from, name: row.name, renamed, reworded };
    const told = renamed ? `Skill renamed: ${from} is now ${row.name}${reworded ? ', with a new description' : ''}` : reworded ? `Skill reworded: ${row.name}` : '';
    // (the words taken away are told, so the reader can put them back under Edit)
    const lost = reworded && old ? `The description was: "${old}".` : '';
    return { summary: told && `${told}.${lost && ` ${lost}`}`, narrate: false, data: { v2: { key: `skills.reword:${row.id}`, result }, ...(told ? { card: { line: told, ...(lost ? { detail: lost } : {}) } } : {}) } };
}
