// The `skills.unroll` command: takes back what a roll the story never reached did to the reader (checks/unreached.js): its practice
// points, its Strain and wound steps, and a skill the reply's rolls added that has no practice left (`learned`). Only the checks module may ask; once per check.

import { isRecord } from './shape.js';
import { draftSkills } from './draft.js';
import { draftCondition } from './condition-draft.js';
import { conditionOf } from './condition-state.js';
import { addStrain, addWounds } from './condition-change.js';
import { writeCondition } from './condition-hit-run.js';
import { stepCondition } from './condition-stepped.js';
import { WOUND_MAX } from './condition-wounds.js';
import { STRAIN_MAX } from './condition-strain.js';
import { asRolled } from './ordinary.js';

const quiet = { summary: '', narrate: false };
const count = value => (Number.isSafeInteger(value) && value > 0 ? value : 0);

/** `skills.unroll({ check, skill?, points?, learned?, strain?, wounds? })` as a command handler. */
export function unrollSkill(ctx, payload) {
    if (ctx.caller !== 'checks') ctx.fail('REFUSED', 'A roll is taken back by its check.');
    if (!isRecord(payload) || typeof payload.check !== 'string') ctx.fail('INVALID', 'skills.unroll takes { check, skill?, points?, learned?, strain?, wounds? }.');
    if (!ctx.claim(`skills:unroll:${payload.check}`)) return quiet;
    const points = count(payload.points);
    if (points || payload.learned === true) {
        const slice = draftSkills(ctx);
        const row = slice.skills[payload.skill];
        const left = Math.max(0, (row?.points ?? 0) - points);
        if (row) {
            ctx.ifThere('skills', `/skills/${row.id}`);
            // (a skill the story has described since is the story's: it stays)
            if (payload.learned === true && left === 0 && asRolled(row)) delete slice.skills[row.id];
            else slice.skills[row.id] = { ...row, points: left };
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
