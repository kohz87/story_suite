// Answers what a wearer has on and its soak, and the `inventory.gear` answer with the reader's load.

import { soakFor } from '../stats.js';
import { soakRecord } from './soak.js';
import { wornStacks } from './worn.js';

/** What `owner` has on, by place: { weapon, body, 'off-hand', head, cloak, feet, 'accessory-1', 'accessory-2' } → { name, rarity, soak, cond, broken } | null. */
function wornBy(state, owner, condOf) {
    const inventory = state?.domains?.inventory;
    const out = {};
    for (const [place, worn] of Object.entries(wornStacks(state, owner))) {
        if (!worn) { out[place] = null; continue; }
        const cond = condOf(worn.stack, inventory);
        out[place] = { name: worn.def.name, rarity: worn.def.rarity, soak: soakFor(worn.def, cond, place), cond, broken: cond <= 0 };
    }
    return out;
}

/**
 * `inventory.gear { owner }`: { on: true, owner, slots: { [place]: { name, rarity, soak, cond, broken } | null },
 *   soak: { total, pieces: [{ place, name, soak }] } (torn and broken pieces give none), carry: { load, capacity, encumbered, penalty } }.
 * `carry` is the reader's own (`picture`, load-people.js) for owner `party`; nobody else has a load limit.
 */
export function gearAnswer(state, args, { condOf, penalty, picture = null }) {
    const owner = typeof args?.owner === 'string' && args.owner ? args.owner : 'party';
    const mine = owner === 'party' && picture ? picture : { load: 0, capacity: 0, encumbered: false };
    return {
        on: true, owner, slots: wornBy(state, owner, condOf), soak: soakRecord(state, owner, condOf),
        carry: { load: mine.load, capacity: mine.capacity, encumbered: mine.encumbered, penalty: mine.encumbered ? penalty : 0 },
    };
}
