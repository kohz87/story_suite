// Whether the reply being written is one nothing is asked in: a fight, a rest or a long jump, by the world pulse's own reasons. They are read against what
// the reply before left in `ready.now`, never against the pulse's results, so they hold with the pulse off too.

import { skipReason } from '../../world/pulse/effects.js';
import { restedSince } from '../../world/pulse/effects-parts/skip.js';
import { STALE_REPLIES } from '../../world/pulse/effects-parts/limits.js';
import { fightOn, foesLeftover, foesSignature } from '../../cast/cast/entries.js';
import { LIMITS } from './domain.js';

const isInt = value => Number.isSafeInteger(value);
const cut = text => text.slice(0, LIMITS.foes);

/** The story minute of `state`, or null with no clock. */
export const clockNow = state => { const minutes = state?.domains?.director?.time?.minutes; return isInt(minutes) ? minutes : null; };

/** What `now` keeps of a fight's foes: `{ foes, still }` (the live groups and how many replies running they read the same), {} with none. */
export function foesKept(state, before) {
    const foes = cut(foesSignature(state));
    return foes ? { foes, still: before?.foes === foes && isInt(before.still) ? before.still + 1 : 1 } : {};
}

/** 'fight', 'rest', 'jump' or '' for the reply after `state`; `before`: the slot `now` the reply before left (null: none). */
export function skipFor(state, before) {
    const clock = clockNow(state);
    const foes = foesSignature(state);
    const seen = before?.foes === cut(foes) && isInt(before?.still) ? Array.from({ length: Math.min(before.still, STALE_REPLIES) }, () => ({ foes })) : [];
    const reason = skipReason({
        fight: fightOn(null, state, { leanOn: !foesLeftover(state, seen, STALE_REPLIES) }), rested: restedSince(state, before?.clock, clock),
        jumpMinutes: isInt(before?.clock) && clock !== null ? clock - before.clock : null, clock,
    });
    // (no clock is no reason here: then only replies count)
    return reason === 'clock' ? '' : reason;
}
