// The `skills.learn` command: a new skill for the reader. A story's `+ skill` line writes it with its evidence (once per reply and name); the
// reader's own Edit writes it with a write id (a retry is the same write). Its strain cost is set here and kept. Refused at the list's cap and
// for a name the reader already has. Companions' skills are never made here (NPC State keeps them).

import { MAX_SKILLS, SKILL_ID } from './ids.js';
import { RANK_NAMES } from './ranks.js';
import { isRecord } from './shape.js';
import { skillRow, standingOf } from './row.js';
import { fillRolled } from './learn-rolled.js';
import { skillFields } from './fields.js';
import { findSkill, skillsOf } from './state.js';
import { draftSkills } from './draft.js';
import { WRITE_ID, fingerprintOf, idFrom, remember, retryOf } from '../world/writes.js';

const FIELDS = ['name', 'cost', 'rank', 'description', 'evidence', 'write'];
const EVIDENCE = /^[a-z]{2}_[0-9a-z]{8}$/;

/** `skills.learn` as a command handler: → { summary, narrate, data }. */
export function learnSkill(ctx, payload) {
    if (!isRecord(payload)) ctx.fail('INVALID', 'skills.learn takes an object.');
    const extra = Object.keys(payload).find(key => !FIELDS.includes(key));
    if (extra) ctx.fail('INVALID', `skills.learn does not take "${extra}".`);
    if (payload.name === undefined) ctx.fail('INVALID', 'skills.learn needs a name.');
    const fields = skillFields(ctx, payload);
    const isReader = ctx.cause === 'ui' && !ctx.caller;
    const fingerprint = fingerprintOf('skills.learn', payload);
    const slice = draftSkills(ctx);
    if (isReader) {
        if (!WRITE_ID.test(payload.write ?? '')) ctx.fail('INVALID', 'skills.learn needs the id of the write that asks for it.');
        const retry = retryOf(slice.writes, payload.write, fingerprint);
        if (retry?.conflict) ctx.fail('CONFLICT', 'That write was already made with another meaning.');
        if (retry?.result) return { summary: '', narrate: false, data: { v2: { key: `skills.learn:${retry.result.skill}`, result: retry.result } } };
    } else {
        if (!EVIDENCE.test(payload.evidence ?? '')) ctx.fail('INVALID', 'skills.learn needs the evidence it stands on.');
        if (!ctx.claim(`skills:learn:${payload.evidence}:${fields.name.toLowerCase()}`)) ctx.fail('REFUSED', 'That skill was already taught by this reply.');
    }
    const held = findSkill(slice, { name: fields.name });
    const filled = held && !isReader ? fillRolled(ctx, slice, held, fields) : null;
    if (filled) return learned(filled, standingOf(filled).rank, true);
    if (held) ctx.fail('REFUSED', `The reader already has ${fields.name}.`);
    if (skillsOf(slice).length >= MAX_SKILLS) ctx.fail('LIMITED', `The reader can keep at most ${MAX_SKILLS} skills.`);
    const id = idFrom(ctx, 'sk', slice.skills);
    if (!SKILL_ID.test(id)) ctx.fail('FAILED', 'No skill id.');
    const row = skillRow({ id, name: fields.name, description: fields.description ?? '', cost: fields.cost ?? 'free', rank: fields.rank ?? 0 });
    slice.skills[id] = row;
    const done = learned(row, fields.rank ?? 0, !isReader);
    if (isReader) remember(slice.writes, payload.write, fingerprint, done.data.v2.result);
    return done;
}

/** What a learned skill's receipt says. */
function learned(row, rank, narrate) {
    const result = { skill: row.id, name: row.name, rank, cost: row.cost };
    return {
        summary: `${row.name} learned: ${RANK_NAMES[result.rank]}, ${row.cost}.`,
        narrate,
        data: { v2: { key: `skills.learn:${row.id}`, result }, card: { line: `New skill: ${row.name} (${RANK_NAMES[result.rank]})` } },
    };
}
