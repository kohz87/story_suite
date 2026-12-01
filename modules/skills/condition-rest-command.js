// The `skills.heal` and `skills.rest` commands: a story's healing of wound steps (`~ heal you | steps: n`), and a rest (`~ rest you | kind: night|short`):
// a night's sleep sets the strain to Fresh and a short rest takes one step off it. Both once per line key; the strain is a set (ctx.absolute).

import { isRecord } from './shape.js';
import { draftSkills } from './draft.js';
import { conditionOf } from './condition-state.js';
import { addWounds, restCond } from './condition-change.js';
import { markChanged } from './condition-hit-run.js';

const KINDS = ['night', 'short'];

/** `skills.heal` as a command handler: → { summary, narrate, data }. */
export function healReader(ctx, payload) {
    if (!isRecord(payload) || Object.keys(payload).some(key => !['steps', 'key'].includes(key))) ctx.fail('INVALID', 'skills.heal takes { steps, key }.');
    if (ctx.cause === 'ui') ctx.fail('REFUSED', 'Healing is written by the story.');
    if (!Number.isSafeInteger(payload.steps) || payload.steps < 1 || payload.steps > 5) ctx.fail('INVALID', 'steps is a whole number from 1 to 5.');
    if (typeof payload.key !== 'string' || !payload.key) ctx.fail('INVALID', 'A heal needs the key of its line.');
    if (!ctx.claim(`skills:heal:${payload.key}`)) return { summary: '', narrate: false, data: { v2: { key: `skills.heal:${payload.key}`, result: { applied: 0 } } } };
    const slice = draftSkills(ctx);
    const prev = conditionOf(slice.condition);
    const { cond, applied } = addWounds(prev, -payload.steps);
    slice.condition = cond;
    markChanged(ctx, 'skills', '/condition', prev, cond);
    const healed = -applied;
    return { summary: healed > 0 ? `You heal ${healed} wound step${healed === 1 ? '' : 's'}.` : 'Nothing to heal.', narrate: true, data: { v2: { key: `skills.heal:${payload.key}`, result: { applied: healed, wounds: cond.wounds } } } };
}

/** `skills.rest` as a command handler: → { summary, narrate, data }. */
export function restReader(ctx, payload) {
    if (!isRecord(payload) || Object.keys(payload).some(key => !['kind', 'key'].includes(key))) ctx.fail('INVALID', 'skills.rest takes { kind, key }.');
    if (ctx.cause === 'ui') ctx.fail('REFUSED', 'Rest is written by the story.');
    if (!KINDS.includes(payload.kind)) ctx.fail('INVALID', 'kind is night or short.');
    if (typeof payload.key !== 'string' || !payload.key) ctx.fail('INVALID', 'A rest needs the key of its line.');
    if (!ctx.claim(`skills:rest:${payload.key}`)) return { summary: '', narrate: false, data: { v2: { key: `skills.rest:${payload.key}`, result: { strain: null } } } };
    const slice = draftSkills(ctx);
    const prev = conditionOf(slice.condition);
    const cond = restCond(prev, payload.kind);
    slice.condition = cond;
    if (cond.strain !== prev.strain) ctx.absolute?.('skills', '/condition/strain');
    const summary = payload.kind === 'night' ? 'You sleep the night and wake fresh.' : 'You rest a while and feel less worn.';
    return { summary, narrate: true, data: { v2: { key: `skills.rest:${payload.key}`, result: { strain: cond.strain } } } };
}
