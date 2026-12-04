// The `~ hit` change line: `~ hit <who> | steps: n | why: cause` (the optional `fight:` names the fight a shield turns one hit in). It goes to
// skills.hit for the reader, or to people.hit for a person NPC State knows.

import { labelOf } from './line-labels.js';
import { lineKey, replyKeyOf, routeOf, stepsOf } from './condition-route.js';

/** Applies one `~ hit` line. */
export function applyHitLine(ctx, line) {
    const target = routeOf(ctx, line?.name);
    const payload = { steps: stepsOf(ctx, labelOf(line, 'steps')), key: lineKey(ctx, line, target) };
    // (a shield turns one hit a fight: the line's `fight:` label when it names one, else the reply, so the hits of one reply share a fight)
    payload.fight = (labelOf(line, 'fight') || replyKeyOf(ctx)).slice(0, 80);
    if (target.reader) return { ...ctx.call('skills.hit', payload), narrate: true };
    return { ...ctx.call('people.hit', { id: target.key, ...payload }), narrate: true };
}
