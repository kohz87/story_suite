// Story Director v2, part **cast**: querying atlas travel times, known roads, and party goal links.

import { flat } from '../domain.js';
import { orderedThreads } from '../../../time/tracker/convert.js';
import { ask } from './query.js';

/** `(from, to)` → days of travel by the atlas's trip (`atlas.travel`), or null when nothing says. `old`: by the rules before 22 Dec (a pulse step stored before them). */
export const travelOf = (query, { old = false } = {}) => (from, to) => {
    const trip = ask(query, 'atlas.travel', { from, to, ...(old ? { old } : {}) }, null);
    return Number.isFinite(trip?.days) ? trip.days : null;
};

/** The same by known roads only (the reach rule's, world.js `reachDays`): a trip the atlas estimated from map coordinates (`source: 'map'`) is null. */
export const roadsOf = (query, { old = false } = {}) => (from, to) => {
    const trip = ask(query, 'atlas.travel', { from, to, ...(old ? { old } : {}) }, null);
    return trip?.source === 'routes' && Number.isFinite(trip.days) ? trip.days : null;
};

/** What can really link a goal to the party (world.js `linkOf`): the open threads (a secret never counts) and the names of what the party carries. */
export function linksOf(query, state) {
    const rows = ask(query, 'inventory.items', { owner: 'party' }, []);
    return {
        threads: orderedThreads(state?.domains?.director).filter(thread => thread.status === 'active' && thread.kind !== 'secret').map(thread => ({ key: thread.key, fields: thread.fields ?? {} })),
        items: (Array.isArray(rows) ? rows : []).map(row => flat(row?.name)).filter(Boolean),
    };
}
