// The skills queries: the reader's skills as the You tab shows them (`skills.list`), one row by id or name (`skills.skill`, which checks reads
// for a roll), and the persona's name stored by Edit (`skills.reader`, which a check's `who:` may use). Pure: reads the state only (a query
// has no settings, so the rank's bonus is checks' to work out).

import { skillsOf, findSkill } from './state.js';
import { skillCalled } from './former.js';
import { skillView, standingOf } from './row.js';
import { conditionQueries } from './condition-queries.js';

export const queries = Object.freeze({
    ...conditionQueries,
    /** `skills.list({}) -> [view]`: the reader's skills, in the order learned. */
    'skills.list': state => skillsOf(state?.domains?.skills).map(skillView),
    /** `skills.skill({ id? | name? }) -> row | null`: one of the reader's skills, also by a name it had before. */
    'skills.skill': (state, args) => {
        const slice = state?.domains?.skills;
        const row = typeof args?.id === 'string' ? findSkill(slice, { id: args.id }) : skillCalled(slice, args?.name);
        return row ? { id: row.id, name: row.name, description: row.description, cost: row.cost, ...standingOf(row) } : null;
    },
    /** `skills.reader({}) -> { name }`: the persona's name stored by Edit ('' before it). */
    'skills.reader': state => ({ name: typeof state?.domains?.skills?.name === 'string' ? state.domains.skills.name : '' }),
});
