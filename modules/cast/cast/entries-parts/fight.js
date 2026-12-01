// Story Director v2, part **cast**: whether a live foe stands on a Foes block (a module that runs fights is not part of the suite).

import { leanFight } from './foes.js';

/**
 * Whether a fight is on now: a live foe on a Foes block of `state` (`leanOn`: that reading is on). `query` stays in the signature
 * of the callers; nothing answers a fight query any more.
 */
export function fightOn(_query, state = null, { leanOn = true } = {}) {
    return leanOn && leanFight(state);
}
