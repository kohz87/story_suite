// The skills queries: the reader's skills as the You tab shows them (`skills.list`), one row by id or name (`skills.skill`, which checks reads
// for a roll), and the name given at character creation (`skills.reader`, which a check's `who:` may use). Pure: reads the state only (a query
// has no settings, so the rank's bonus is checks' to work out).

import { skillsOf, findSkill } from './state.js';
import { skillView, standingOf } from './row.js';
import { conditionQueries } from './condition-queries.js';

export const queries = Object.freeze({
    ...conditionQueries,
    /** `skills.list({}) -> [view]`: the reader's skills, in the order learned. */
    'skills.list': state => skillsOf(state?.domains?.skills).map(skillView),
    /** `skills.skill({ id? | name? }) -> row | null`: one of the reader's skills. */
    'skills.skill': (state, args) => {
        const row = findSkill(state?.domains?.skills, { id: typeof args?.id === 'string' ? args.id : null, name: args?.name ?? null });
        return row ? { id: row.id, name: row.name, description: row.description, cost: row.cost, ...standingOf(row) } : null;
    },
    /** `skills.reader({}) -> { name }`: the name given at character creation ('' before it). */
    'skills.reader': state => ({ name: typeof state?.domains?.skills?.name === 'string' ? state.domains.skills.name : '' }),
});
