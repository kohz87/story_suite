// The queries `mounts.list` and `mounts.pace`.

import { MOUNTS_FEATURE } from './feature.js';
import { alongRows } from './along.js';
import { mountRows, mountsPace } from './rows.js';

/**
 * The queries: `mounts.list` → rows (with each animal's age today; `along: true`: only those that go along, along.js), `mounts.pace` → the party's pace by those
 * that go along, or null (`every: true`: by every mount, as a trip of a reply without the rule mark `tripWith` was planned). `riders(state)` says how many have to be carried.
 */
export function createMountsQueries({ riders = () => 1 } = {}) {
    return {
        'mounts.list': Object.assign((state, args, tools) => { const rows = mountRows(state, tools?.query); return args?.along === true ? alongRows(state, rows, tools?.query) : rows; }, { feature: MOUNTS_FEATURE }),
        'mounts.pace': Object.assign((state, args, tools) => {
            let people = 1;
            try { people = riders(state); } catch { people = 1; }
            const rows = mountRows(state);
            return mountsPace(state, people, args?.every === true ? rows : alongRows(state, rows, tools?.query));
        }, { feature: MOUNTS_FEATURE }),
    };
}
