// The carry answer as other parts of the inventory ask for it.

import { isPlainObject } from '../../scene/domains/common.js';
import { isCount, CARRY_MAX } from '../state.js';

/** What answers `items.carry` (a carry module's own answer, else Story Block's: own-load.js), or null when nothing answers: no limit. */
export function carryAnswer(ask, args) {
    try {
        const said = ask('items.carry', args);
        return isPlainObject(said) ? said : null;
    } catch { return null; }
}

/** The capacity a def carries as a bag (a pack item's `carry`), or null. */
export const defCarry = def => (isCount(def?.carry, 1) && def.carry <= CARRY_MAX ? def.carry : null);
