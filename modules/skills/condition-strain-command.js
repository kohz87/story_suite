// The `skills.strain` command: the strain a check's try costs its user (the reader here; a companion's is people.strain). Called by checks in the same
// transaction as the roll and the practice, once per check. The edge on the roll was worked out before the die (condition-try.js); this writes the
// strain steps and, for a bad result at Spent, the wound steps. A `dc` in the payload (rule mark skillsPass) sets the steps, a skill or none, and
// a wound at Spent is told; else the skill's cost sets them.

import { isRecord } from './shape.js';
import { SKILL_ID } from './ids.js';
import { draftSkills } from './draft.js';
import { draftCondition } from './condition-draft.js';
import { conditionOf } from './condition-state.js';
import { applyTry } from './condition-try.js';
import { writeCondition } from './condition-hit-run.js';
import { checkNumbers } from './numbers.js';
import { stepCondition } from './condition-stepped.js';
import { WOUND_MAX } from './condition-wounds.js';
import { STRAIN_MAX } from './condition-strain.js';

const FIELDS = ['skill', 'check', 'band', 'dc'];
const BANDS = ['great', 'success', 'at a cost', 'failure'];
const CHECK_ID = /^ck_[0-9a-z]{8}$/;

/** `skills.strain` as a command handler: → { summary, narrate, data }. A skill the reader lacks changes nothing, nor (with no `dc`) one with no cost; with a `dc`, `skill` may be left out (an untrained try). */
export function strainFromTry(ctx, payload) {
    if (!isRecord(payload)) ctx.fail('INVALID', 'skills.strain takes an object.');
    const extra = Object.keys(payload).find(key => !FIELDS.includes(key));
    if (extra) ctx.fail('INVALID', `skills.strain does not take "${extra}".`);
    if (ctx.caller !== 'checks') ctx.fail('REFUSED', 'Strain comes from a check.');
    const untrained = payload.skill === undefined && payload.dc !== undefined;
    if (!untrained && !SKILL_ID.test(payload.skill ?? '')) ctx.fail('INVALID', 'A skill id looks like sk_k3f9a2qz.');
    if (!CHECK_ID.test(payload.check ?? '')) ctx.fail('INVALID', 'A check id looks like ck_k3f9a2qz.');
    if (!BANDS.includes(payload.band)) ctx.fail('INVALID', 'A band is great, success, at a cost or failure.');
    if (payload.dc !== undefined && (!Number.isSafeInteger(payload.dc) || payload.dc < 1 || payload.dc > 40)) ctx.fail('INVALID', 'dc is a whole number from 1 to 40.');
    const row = untrained ? null : draftSkills(ctx).skills?.[payload.skill];
    if ((!untrained && (!row || (payload.dc === undefined && row.cost === 'free'))) || !ctx.claim(`skills:strain:${payload.check}`)) return { summary: '', narrate: false, data: { v2: { key: `skills.strain:${payload.check}`, result: null } } };
    const held = draftCondition(ctx);
    const prev = conditionOf(held);
    const { cond, effects } = applyTry({ cond: prev, cost: row?.cost, dc: payload.dc, band: payload.band, numbers: checkNumbers(ctx, payload.dc !== undefined || undefined) });
    writeCondition(held, prev, cond);
    stepCondition(ctx, 'skills', '/condition/strain', effects.strainSteps, STRAIN_MAX);
    stepCondition(ctx, 'skills', '/condition/wounds', effects.badWoundSteps, WOUND_MAX);
    const told = payload.dc !== undefined && effects.badWoundSteps > 0 ? 'You were Spent: the failure cost a wound (already counted).' : '';
    return { summary: told, narrate: Boolean(told), data: { v2: { key: `skills.strain:${payload.check}`, result: { strain: cond.strain, wounds: cond.wounds, edge: effects.edge } } } };
}
