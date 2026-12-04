// The `skills.timeHeal` command: healing by time. The time module's settle (the story director's `time.settle`) calls it once for each settled span
// of story time, with the span's start and end minutes. A wound step heals each time the story clock passes another `woundHealDays` days
// (condition-heal-time.js), so many short spans add up. The reader is healed here; companions by people.timeHeal, which gets the same steps.

import { isRecord } from './shape.js';
import { draftCondition } from './condition-draft.js';
import { conditionOf } from './condition-state.js';
import { addWounds } from './condition-change.js';
import { healSteps } from './condition-heal-time.js';
import { writeCondition } from './condition-hit-run.js';
import { stepCondition } from './condition-stepped.js';
import { WOUND_MAX } from './condition-wounds.js';
import { checkNumbers } from './numbers.js';

// (the module that owns time.settle)
const CALLER = 'story-director';

/** `skills.timeHeal` as a command handler: → { summary, narrate, data }. */
export function healByTime(ctx, payload) {
    if (!isRecord(payload) || !Number.isSafeInteger(payload.from) || !Number.isSafeInteger(payload.now)) {
        ctx.fail('INVALID', 'skills.timeHeal takes { from, now } (the settled span\'s start and end minutes).');
    }
    if (ctx.caller !== CALLER) ctx.fail('REFUSED', 'Healing by time comes from the story clock.');
    const key = `${payload.from}:${payload.now}`;
    const done = applied => ({ summary: '', narrate: false, data: { v2: { key: `skills.timeHeal:${key}`, result: { applied } } } });
    const steps = healSteps(payload.from, payload.now, checkNumbers(ctx).woundHealDays);
    if (steps === 0 || !ctx.claim(`skills:time:${key}`)) return done(0);
    const held = draftCondition(ctx);
    const prev = conditionOf(held);
    const { cond, applied } = addWounds(prev, -steps);
    writeCondition(held, prev, cond);
    stepCondition(ctx, 'skills', '/condition/wounds', -steps, WOUND_MAX);
    try {
        ctx.call('people.timeHeal', { steps });
    } catch (error) {
        // (a host without NPC State's command: the reader is still healed)
        if (error?.code !== 'UNKNOWN_COMMAND' && !(error instanceof TypeError)) throw error;
    }
    return done(0 - applied);
}
