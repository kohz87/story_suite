// The `skills.timeHeal` command: healing by time. The time module's settle calls it (caller `time`) once for each settled span of story time, with the
// whole days that span holds and a key for the span (its start and end minutes), so a replay of the same settle is the same heal. The reader is
// healed here; companions are healed by people.timeHeal, which this asks with the same days.

import { isRecord } from './shape.js';
import { draftSkills } from './draft.js';
import { conditionOf } from './condition-state.js';
import { addWounds } from './condition-change.js';
import { healSteps } from './condition-heal-time.js';
import { markChanged } from './condition-hit-run.js';
import { checkNumbers } from './numbers.js';

const KEY = /^-?\d+:-?\d+$/;

/** `skills.timeHeal` as a command handler: → { summary, narrate, data }. */
export function healByTime(ctx, payload) {
    if (!isRecord(payload) || !Number.isSafeInteger(payload.days) || payload.days < 0 || !KEY.test(payload.key ?? '')) {
        ctx.fail('INVALID', 'skills.timeHeal takes { days, key } (key is the span\'s start and end minutes).');
    }
    if (ctx.caller !== 'time') ctx.fail('REFUSED', 'Healing by time comes from the story clock.');
    if (!ctx.claim(`skills:time:${payload.key}`)) return { summary: '', narrate: false, data: { v2: { key: `skills.timeHeal:${payload.key}`, result: { applied: 0 } } } };
    const steps = healSteps(payload.days, checkNumbers(ctx).woundHealDays);
    const slice = draftSkills(ctx);
    const prev = conditionOf(slice.condition);
    const { cond, applied } = addWounds(prev, -steps);
    if (applied !== 0) {
        slice.condition = cond;
        markChanged(ctx, 'skills', '/condition', prev, cond);
    }
    try {
        ctx.call('people.timeHeal', { days: payload.days });
    } catch {
        // (with NPC State off or absent, the reader is still healed)
    }
    return { summary: '', narrate: false, data: { v2: { key: `skills.timeHeal:${payload.key}`, result: { days: payload.days, applied: -applied } } } };
}
