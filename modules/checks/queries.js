// The checks module's queries: the policy (for writers' expectedHash and the data modules), and the results log: one reply's rows (what the
// reply's Rolls fold shows) and the newest rows (what Pulse and checks' Recent checks shows). Pure: reads the state and the settings tools only.

import { projection } from './state.js';
import { rowsFor, recentRows } from './results.js';

const settingsOf = tools => {
    try {
        const values = typeof tools?.settings === 'function' ? tools.settings() : null;
        return values && typeof values === 'object' ? values : {};
    } catch {
        return {};
    }
};

export const queries = Object.freeze({
    /** `checks.policy({}) -> { actors, defaultActor, social, hash }`: the read-only projection writers compare `expectedHash` with. */
    'checks.policy': (state, _args, tools) => projection(state?.domains?.checks, settingsOf(tools)),
    /** `checks.results({ evidence }) -> [row]`: the checks a reply's evidence stands on, in the order they were made. */
    'checks.results': (state, args) => rowsFor(state?.domains?.checks?.log, typeof args?.evidence === 'string' ? args.evidence : ''),
    /** `checks.recent({ limit? }) -> [row]`: the newest checks across replies (at most 60; default 20). */
    'checks.recent': (state, args) => recentRows(state?.domains?.checks?.log, args?.limit),
});
