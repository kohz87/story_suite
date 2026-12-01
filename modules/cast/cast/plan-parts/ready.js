// Story Director v2, part **cast**: reading what the planner has for a key right now, without waiting for it.

/**
 * The state of the plan for `key` at this moment, read from `plans` (createPlans) without waiting: 'none' (never asked, or dropped),
 * 'pending' (still in flight) or 'settled' (done or failed; `readyPlan` gives the entry). Synchronous: a reply reads its plan this way
 * and goes on whichever it is.
 */
export function planState(plans, key) {
    const entry = plans?.peek?.(key) ?? null;
    if (!entry) return 'none';
    return entry.status === 'pending' ? 'pending' : 'settled';
}

/** The settled entry for `key` (its status is 'done' or 'failed'), else null. Synchronous: never awaits a planner call. */
export function readyPlan(plans, key) {
    return planState(plans, key) === 'settled' ? plans.peek(key) : null;
}
