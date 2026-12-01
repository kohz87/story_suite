// The `skills.timeHeal` command: healing by time. Once per reply, the whole days the clock moved in it heal a wound step each `woundHealDays`
// (the Check numbers). The reader is healed here; companions are healed by people.timeHeal, which this asks with the same days.

import { draftSkills } from './draft.js';
import { conditionOf } from './condition-state.js';
import { addWounds } from './condition-change.js';
import { healSteps } from './condition-heal-time.js';
import { daysMoved } from './condition-days.js';
import { markChanged } from './condition-hit-run.js';
import { checkNumbers } from './numbers.js';

/** `skills.timeHeal` as a command handler: → { summary, narrate, data }. */
export function healByTime(ctx) {
    if (ctx.cause === 'ui') ctx.fail('REFUSED', 'Healing by time is the story\'s clock.');
    const sid = ctx.reply?.sid ?? null;
    if (!sid || !ctx.claim(`skills:time:${sid}`)) return { summary: '', narrate: false, data: { v2: { key: 'skills.timeHeal', result: { applied: 0 } } } };
    const days = daysMoved(ctx);
    const steps = healSteps(days, checkNumbers(ctx).woundHealDays);
    const slice = draftSkills(ctx);
    const prev = conditionOf(slice.condition);
    const { cond, applied } = addWounds(prev, -steps);
    if (applied !== 0) {
        slice.condition = cond;
        markChanged(ctx, 'skills', '/condition', prev, cond);
    }
    try {
        ctx.call('people.timeHeal', { days });
    } catch {
        // (with NPC State off or absent, the reader is still healed)
    }
    return { summary: '', narrate: false, data: { v2: { key: 'skills.timeHeal', result: { days, applied: -applied } } } };
}
