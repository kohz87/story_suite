// The `~ heal` change line: `~ heal <who> | steps: n`, a story's healing of wound steps. Goes to skills.heal for the reader, or people.heal for a person.

import { labelOf } from './line-labels.js';
import { lineKey, routeOf, stepsOf } from './condition-route.js';

/** Applies one `~ heal` line; `at` is the line's place in its reply. */
export function applyHealLine(ctx, line, at = 0) {
    const target = routeOf(ctx, line?.name);
    const payload = { steps: stepsOf(ctx, labelOf(line, 'steps')), key: lineKey(ctx, line, at) };
    if (target.reader) return { ...ctx.call('skills.heal', payload), narrate: true };
    return { ...ctx.call('people.heal', { id: target.key, ...payload }), narrate: true };
}
