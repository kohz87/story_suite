// The "grew in this reply" claim a check's practice and a practice line share for one skill (the reader's use-command.js, a companion's
// people/domain/skill-grow.js), and giving it back: when the only roll that practised the skill was not reached (rule mark unreachedFrees), the
// reply may practise it once after all.

/** Takes the claim `key`: true when the skill may grow now (it has not grown in this reply, or that growth was given back). */
export function mayGrow(ctx, key) {
    return ctx.claim(key) || (ctx.claimed(`${key}:freed`) && ctx.claim(`${key}:again`));
}

/** Gives the claim `key` back, once. */
export function freeGrowth(ctx, key) {
    ctx.claim(`${key}:freed`);
}
