// The Bag's rows with a stabled story mount's load at the mount's place (static rule mark `cartLoad`): a stack on a mount that is not with the party is
// shown where the mount is, as a thing left there. Pure over the rows (queries-parts/list.js listItems') and the mounts' stands (mount-load.js).

import { standOf } from './mount-load.js';

/** `rows` with `place` (and `onMount`, the mount's name) on every row that is on a stabled mount, the rows inside a bag on it too. */
export function stabledRows(rows, inv, stands) {
    if (!stands.size || !rows.some(row => row.on !== undefined)) return rows;
    return rows.map(row => {
        const stand = row.place === undefined ? standOf(inv, stands, inv.stacks[row.stack]) : null;
        return stand?.withParty === false ? { ...row, place: stand.place, onMount: stand.name } : row;
    });
}
