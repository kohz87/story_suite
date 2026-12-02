// The `people.travelling` query: who is travelling with you, read at answer time from the people rows and the away table (nothing stored).
// `{ withAway: true }` keeps those away, each marked `away: true` (still with You, not here).
// Answers null when the chat has no people slice (as `people.list` does); otherwise `[{ id, name, aliases, present }]` (see travelling-rows.js).
// The Here tab's order and the interaction policy (core/interaction/travelling.js) both read it.

import { tables } from '../away/away-domain.js';
import { travellingRows } from './travelling-rows.js';

export const TRAVELLING_QUERY = 'people.travelling';

/** The query's answer for `state`; `tools.query` asks `people.list`. */
export function travellingQuery(state, args, tools) {
    let rows = null;
    try { rows = typeof tools?.query === 'function' ? tools.query('people.list', {}) : null; } catch { rows = null; }
    if (!Array.isArray(rows)) return null;
    return travellingRows(rows, tables(state?.domains?.away).away, { withAway: args?.withAway === true });
}
