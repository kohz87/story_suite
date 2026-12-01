// Wounds heal as story time passes: each settle asks the Skills module to heal over the span it settled, inside the settle's own receipt, so
// deleting or swiping the reply whose time it was takes the healing back with it.

const SKILLS_FEATURE = 'skills.enabled';

/** Heals over the span `done` settled ({ from, now }): nothing for the first settle, a clock that did not move on, or with Skills off. */
export function healSettled(ctx, done) {
    if (done.from === null || done.now <= done.from) return;
    if (typeof ctx.feature !== 'function' || ctx.feature(SKILLS_FEATURE) !== true) return;
    ctx.call('skills.timeHeal', { from: done.from, now: done.now });
}
