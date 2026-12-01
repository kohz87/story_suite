// The skills queries: the reader's skills as the You tab shows them (`skills.list`, with each rank's bonus from the check numbers), and one
// row by id or name (`skills.skill`, which checks reads for a roll). Pure: reads the state and the settings tools only.

import { skillsOf, findSkill } from './state.js';
import { skillView } from './row.js';
import { checkNumbers } from './numbers.js';

export const queries = Object.freeze({
    /** `skills.list({}) -> [view]`: the reader's skills, in the order learned. */
    'skills.list': (state, _args, tools) => {
        const numbers = checkNumbers(tools);
        return skillsOf(state?.domains?.skills).map(row => skillView(row, numbers));
    },
    /** `skills.skill({ id? | name? }) -> row | null`: one of the reader's skills. */
    'skills.skill': (state, args) => findSkill(state?.domains?.skills, { id: typeof args?.id === 'string' ? args.id : null, name: args?.name ?? null }) ?? null,
});
