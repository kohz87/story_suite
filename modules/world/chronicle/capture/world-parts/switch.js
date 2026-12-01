// Story Director v2, chronicle part: the feature switch `story-director.world-events` (default off) and the text it teaches the narrator.

export const WORLD_EVENTS = 'story-director.world-events';

// A Re-read that runs a line "again" (its kind's feature now off) sees every declared feature on (ctx.feature), so a chat that never had
// the switch on would take the conditions path. The switch's own query (chronicle.conditionNames, feature-tagged) answers null while the
// switch is really off, whatever the Re-read says: both must agree.
const reallyOn = ctx => {
    try { return ctx.query('chronicle.conditionNames', {}) !== null; } catch { return false; }
};

/** Whether the world-events switch is on for this command (false where the host gives no switches, and on a Re-read while it is off). */
export const worldEventsOn = ctx => typeof ctx?.feature === 'function' && ctx.feature(WORLD_EVENTS) === true && reallyOn(ctx);
