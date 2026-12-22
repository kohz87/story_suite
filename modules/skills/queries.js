// The skills queries: the reader's skills as the You tab shows them (`skills.list`), one row by id or name (`skills.skill`, which checks reads
// for a roll), the room a skill gives a container of its name (`skills.rooms`, which the Bag reads), and the persona's name stored by Edit (`skills.reader`, which a check's `who:` may use). Pure: reads the state only (a query
// has no settings, so the rank's bonus is checks' to work out).

import { skillsOf, findSkill } from './state.js';
import { skillCalled } from './former.js';
import { skillView, standingOf } from './row.js';
import { conditionQueries } from './condition-queries.js';
import { roomOf } from './room.js';
import { SKILLS_FEATURE } from './feature.js';

// Every name that means a skill with a number for its container, with that skill's name and its room at the rank it has.
function roomsOf(slice) {
    const names = new Set(skillsOf(slice).flatMap(row => [row.name, ...(row.was ?? [])]));
    return [...names].flatMap(name => {
        const row = skillCalled(slice, name);
        const room = row && roomOf(row, standingOf(row).rank);
        return typeof room === 'number' ? [{ name, skill: row.name, room }] : [];
    });
}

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
    /**
     * `skills.rooms({ skills? }) -> [{ name, skill, room }]`: what a container called `name` (a skill's name, or one it had before) holds by the
     * skill's description and rank; `skills` another state's rows (a story line reads them as its reply began). Null while Skills is off.
     */
    'skills.rooms': Object.assign((state, args) => roomsOf(args?.skills ? { skills: args.skills } : state?.domains?.skills), { feature: SKILLS_FEATURE }),
    /** `skills.reader({}) -> { name }`: the persona's name stored by Edit ('' before it). */
    'skills.reader': state => ({ name: typeof state?.domains?.skills?.name === 'string' ? state.domains.skills.name : '' }),
});
