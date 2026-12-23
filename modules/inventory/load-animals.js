// The scene's mounts and carts (`mounts.list`) as the reader's carriers: each row's carry (what one of its kind carries, or its own `carry`,
// times its `count`) adds to the reader's limit while it travels with the party. H22: the mounts a chat had before Bag v4 belong to the
// reader, so their limit stays what it was. Pure: the rows are the `mounts.list` rows.

import { kindCarry } from './gear/carry.js';
import { standing } from './mount-stand.js';

const whole = (value, fallback) => (Number.isSafeInteger(value) && value > 0 ? value : fallback);

/**
 * The mounts and carts as load: [{ name, kind, carry, withParty, place, where }], one per row with a name. `carry` is what the row adds; `withParty` is whether it
 * travels with the party (mount-stand.js: its `where` is empty, names `place`, a member of `crew`, or says it is ridden or led; `spots`: the known places, or null),
 * `place` where it stands otherwise, else null (`reach`: mount-stand.js).
 */
export function animalsOf(rows, { place = '', crew = [], spots = null } = {}) {
    return (Array.isArray(rows) ? rows : [])
        .filter(row => row && typeof row.name === 'string' && row.name.trim() !== '')
        .map(row => ({
            name: row.name,
            kind: String(row.kind ?? ''),
            carry: whole(row.carry, kindCarry(row.kind)) * whole(row.count, 1),
            ...standing(row.where, { here: place, crew, spots, placed: row.placed === true }),
            where: String(row.where ?? ''),
        }));
}

/** The load the mounts and carts that travel with the party add: the sum of their `carry`. */
export const animalsCarry = animals => (Array.isArray(animals) ? animals : []).reduce((sum, animal) => (animal.withParty ? sum + animal.carry : sum), 0);
