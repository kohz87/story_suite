// The `skills.unroll` command: takes back what a roll the story never reached did to the reader (checks/unreached.js): its practice
// points and its Strain and wound steps. Only the checks module may ask; once per check.

import { isRecord } from './shape.js';
import { draftSkills } from './draft.js';
import { usedKey } from './use-command.js';
import { freeGrowth } from './used-claim.js';
import { draftCondition } from './condition-draft.js';
import { conditionOf } from './condition-state.js';
import { addStrain, addWounds } from './condition-change.js';
import { writeCondition } from './condition-hit-run.js';
import { stepCondition } from './condition-stepped.js';
import { WOUND_MAX } from './condition-wounds.js';
import { STRAIN_MAX } from './condition-strain.js';

const quiet = { summary: '', narrate: false };
const count = value => (Number.isSafeInteger(value) && value > 0 ? value : 0);

/** `skills.unroll({ check, skill?, points?, strain?, wounds?, frees? })` as a command handler (`frees`: no other roll of the reply practised the skill, so a practice line may). */
export function unrollSkill(ctx, payload) {
    if (ctx.caller !== 'checks') ctx.fail('REFUSED', 'A roll is taken back by its check.');
    if (!isRecord(payload) || typeof payload.check !== 'string') ctx.fail('INVALID', 'skills.unroll takes { check, skill?, points?, strain?, wounds? }.');
    if (!ctx.claim(`skills:unroll:${payload.check}`)) return quiet;
    const points = count(payload.points);
    if (points && payload.frees === true && ctx.reply?.sid) freeGrowth(ctx, usedKey(ctx.reply.sid, payload.skill));
    if (points) {
        const slice = draftSkills(ctx);
        const row = slice.skills[payload.skill];
        if (row) {
            ctx.ifThere('skills', `/skills/${row.id}`);
            slice.skills[row.id] = { ...row, points: Math.max(0, row.points - points) };
        }
    }
    const strain = count(payload.strain);
    const wounds = count(payload.wounds);
    if (strain || wounds) {
        const held = draftCondition(ctx);
        const prev = conditionOf(held);
        writeCondition(held, prev, addWounds(addStrain(prev, -strain).cond, -wounds).cond);
        stepCondition(ctx, 'skills', '/condition/strain', -strain, STRAIN_MAX);
        stepCondition(ctx, 'skills', '/condition/wounds', -wounds, WOUND_MAX);
    }
    return quiet;
}
