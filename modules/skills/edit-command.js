// The `skills.edit` command: the reader's own change to a skill (its name, description, cost, rank, practice, or its removal). Only the reader can make
// it (a story's line cannot), with a write id so a retry is the same write. A rename may not take another skill's name.

import { isRecord } from './shape.js';
import { skillFields } from './fields.js';
import { findSkill } from './state.js';
import { skillRow, standingOf } from './row.js';
import { draftSkills } from './draft.js';
import { SKILL_ID } from './ids.js';
import { WRITE_ID, fingerprintOf, remember, retryOf } from '../world/writes.js';

const FIELDS = ['write', 'id', 'name', 'cost', 'rank', 'progress', 'description', 'remove'];

/** `skills.edit` as a command handler: → { summary, narrate, data }. */
export function editSkill(ctx, payload) {
    if (!isRecord(payload)) ctx.fail('INVALID', 'skills.edit takes an object.');
    const extra = Object.keys(payload).find(key => !FIELDS.includes(key));
    if (extra) ctx.fail('INVALID', `skills.edit does not take "${extra}".`);
    if (ctx.cause !== 'ui' || ctx.caller) ctx.fail('REFUSED', 'Only the reader changes a skill.');
    if (!WRITE_ID.test(payload.write ?? '')) ctx.fail('INVALID', 'skills.edit needs the id of the write that asks for it.');
    if (!SKILL_ID.test(payload.id ?? '')) ctx.fail('INVALID', 'A skill id looks like sk_k3f9a2qz.');
    if (payload.remove !== undefined && typeof payload.remove !== 'boolean') ctx.fail('INVALID', 'remove is true or false.');
    const fingerprint = fingerprintOf('skills.edit', payload);
    const slice = draftSkills(ctx);
    const retry = retryOf(slice.writes, payload.write, fingerprint);
    if (retry?.conflict) ctx.fail('CONFLICT', 'That write was already made with another meaning.');
    if (retry?.result) return { summary: '', narrate: false, data: { v2: { key: `skills.edit:${retry.result.skill}`, result: retry.result } } };
    const row = findSkill(slice, { id: payload.id });
    if (!row) ctx.fail('NOT_FOUND', 'That skill is not there.');
    const result = payload.remove === true ? removeRow(ctx, slice, row) : changeRow(ctx, slice, row, payload);
    remember(slice.writes, payload.write, fingerprint, result);
    return { summary: '', narrate: false, data: { v2: { key: `skills.edit:${row.id}`, result } } };
}

function removeRow(ctx, slice, row) {
    delete slice.skills[row.id];
    return { skill: row.id, removed: true };
}

function changeRow(ctx, slice, row, payload) {
    const fields = skillFields(ctx, payload);
    if (fields.name !== undefined && fields.name.toLowerCase() !== row.name.toLowerCase() && findSkill(slice, { name: fields.name })) {
        ctx.fail('REFUSED', `The reader already has ${fields.name}.`);
    }
    const next = skillRow({ ...row, ...standingOf(row), ...fields });
    // (a rank or practice the reader sets is what it says, whatever replies before it are deleted)
    if (fields.rank !== undefined || fields.progress !== undefined) ctx.absolute('skills', `/skills/${row.id}/points`);
    slice.skills[row.id] = next;
    return { skill: row.id, name: next.name, ...standingOf(next), cost: next.cost, removed: false };
}
