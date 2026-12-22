// The `skills.apply` command: the reader's whole skills change in one write, all or none. It is what the Edit window's Save and Import send:
// `skills` are rows to set (with an id: that skill, which may be renamed; without one: the skill of that name, or a new one when there is none)
// (`fresh: true` is an add that is refused when the name is taken), `remove` are ids to take away, and `merge` are `{ from, into }` pairs of skills that are one (./merge-rows.js). `reader` is the reader's own name (the persona's), which a
// wounds, strain or check line may name; it is stored here so replay does not depend on the live persona.
//  Only the fields given change (a rank or practice that is not given is left, so a middle delete still takes
// its gain). Only the reader; a write id makes a retry the same write.

import { MAX_SKILLS, SKILL_ID } from './ids.js';
import { isRecord } from './shape.js';
import { skillFields } from './fields.js';
import { findSkill, skillsOf } from './state.js';
import { formerNames } from './former.js';
import { skillRow, standingOf } from './row.js';
import { draftSkills } from './draft.js';
import { mergeRows } from './merge-rows.js';
import { keptWords } from './room.js';
import { WRITE_ID, fingerprintOf, idFrom, remember, retryOf } from '../world/writes.js';

const FIELDS = ['write', 'skills', 'remove', 'merge', 'reader'];
const ENTRY = ['id', 'name', 'cost', 'rank', 'progress', 'description', 'fresh'];

const changesIn = result => ['added', 'changed', 'removed', 'merged'].reduce((sum, key) => sum + (result?.[key]?.length ?? 0), 0);
// (a write that only stored the reader's name, as opening Edit does, is no change of theirs to tell about when its reply is deleted)
const editMark = result => (changesIn(result) ? { edit: true } : {});

/** `skills.apply` as a command handler: → { summary, narrate, data }. */
export function applySkills(ctx, payload) {
    if (!isRecord(payload)) ctx.fail('INVALID', 'skills.apply takes an object.');
    const extra = Object.keys(payload).find(key => !FIELDS.includes(key));
    if (extra) ctx.fail('INVALID', `skills.apply does not take "${extra}".`);
    if (ctx.cause !== 'ui' || ctx.caller) ctx.fail('REFUSED', 'Only the reader changes the skills.');
    if (!WRITE_ID.test(payload.write ?? '')) ctx.fail('INVALID', 'skills.apply needs the id of the write that asks for it.');
    const entries = payload.skills ?? [];
    const gone = payload.remove ?? [];
    if (!Array.isArray(entries) || !Array.isArray(gone)) ctx.fail('INVALID', 'skills and remove are lists.');
    if (gone.some(id => !SKILL_ID.test(id ?? ''))) ctx.fail('INVALID', 'A skill id looks like sk_k3f9a2qz.');
    const fingerprint = fingerprintOf('skills.apply', payload);
    const slice = draftSkills(ctx);
    const retry = retryOf(slice.writes, payload.write, fingerprint);
    if (retry?.conflict) ctx.fail('CONFLICT', 'That write was already made with another meaning.');
    if (retry?.result) return { summary: '', narrate: false, data: { ...editMark(retry.result), v2: { key: `skills.apply:${payload.write}`, result: retry.result } } };
    if (payload.reader !== undefined && (typeof payload.reader !== 'string')) ctx.fail('INVALID', 'reader is a name.');
    const merges = payload.merge ?? [];
    if (!Array.isArray(merges)) ctx.fail('INVALID', 'merge is a list.');
    const result = { added: [], changed: [], removed: [], merged: [] };
    const held = new Set();
    if (typeof payload.reader === 'string' && payload.reader.trim()) slice.name = payload.reader.trim().slice(0, 40);
    for (const id of gone) {
        if (!findSkill(slice, { id })) ctx.fail('NOT_FOUND', 'A skill to remove is not there.');
        delete slice.skills[id];
        // (a removal is what it says, whatever replies before it are deleted: without this the later practice or lesson of that skill is refused on replay and the whole Edit is voided)
        ctx.absolute('skills', `/skills/${id}/points`);
        result.removed.push(id);
    }
    for (const entry of entries) setOne(ctx, slice, entry, result, held);
    if (merges.length) mergeRows(ctx, slice, merges, held, result);
    if (!result.merged.length) delete result.merged;
    if (skillsOf(slice).length > MAX_SKILLS) ctx.fail('LIMITED', `The reader can keep at most ${MAX_SKILLS} skills.`);
    remember(slice.writes, payload.write, fingerprint, result);
    const count = changesIn(result);
    return { summary: count ? `Skills: ${result.added.length} added, ${result.changed.length} changed, ${result.removed.length} removed${result.merged ? `, ${result.merged.length} merged` : ''}.` : '', narrate: false, data: { ...editMark(result), v2: { key: `skills.apply:${payload.write}`, result } } };
}

function setOne(ctx, slice, entry, result, held) {
    if (!isRecord(entry)) ctx.fail('INVALID', 'Each skill is an object.');
    const extra = Object.keys(entry).find(key => !ENTRY.includes(key));
    if (extra) ctx.fail('INVALID', `A skill does not take "${extra}".`);
    if (entry.id !== undefined && !SKILL_ID.test(entry.id)) ctx.fail('INVALID', 'A skill id looks like sk_k3f9a2qz.');
    const fields = skillFields(ctx, entry);
    const row = entry.id !== undefined ? findSkill(slice, { id: entry.id }) : findSkill(slice, { name: fields.name });
    if (entry.id !== undefined && !row) ctx.fail('NOT_FOUND', 'That skill is not there.');
    if (row && entry.fresh === true) ctx.fail('REFUSED', `The reader already has ${row.name}.`);
    if (!row) {
        if (fields.name === undefined) ctx.fail('INVALID', 'A new skill needs a name.');
        const id = idFrom(ctx, 'sk', slice.skills);
        slice.skills[id] = skillRow({ id, name: fields.name, description: fields.description ?? '', cost: fields.cost ?? 'free', rank: fields.rank ?? 0, progress: fields.progress ?? 0, ...keptWords(null, fields.description) });
        result.added.push(id);
        return;
    }
    const taken = fields.name !== undefined && fields.name.toLowerCase() !== row.name.toLowerCase() && findSkill(slice, { name: fields.name });
    if (taken) ctx.fail('REFUSED', `The reader already has ${fields.name}.`);
    // (matched by name, the skill keeps the spelling it has)
    if (entry.id === undefined) delete fields.name;
    slice.skills[row.id] = skillRow({ ...row, ...standingOf(row), ...fields, was: formerNames(row, fields.name ?? row.name), ...keptWords(row, fields.description ?? row.description) });
    ctx.bring?.('skills', `/skills/${row.id}/first`);
    // (a rank or practice the reader sets is what it says, whatever replies before it are deleted)
    if (fields.rank !== undefined || fields.progress !== undefined) { ctx.absolute('skills', `/skills/${row.id}/points`); held.add(row.id); }
    result.changed.push(row.id);
}
