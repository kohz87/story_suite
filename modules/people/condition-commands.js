// NPC State's wounds and strain commands and query, for one domain: people.hit, people.strain, people.heal, people.rest, people.timeHeal,
// people.unroll and people.condition. Merged into the people domain the way the skill commands are (domain/skill.js). Public face: peopleCondition.

import { hitPerson, strainPerson } from './condition-hit.js';
import { healPerson, restPerson, timePerson } from './condition-rest.js';
import { conditionOfNpc } from './condition-query.js';
import { unrollPerson } from './condition-unroll.js';

/** → { commands, queries } for a people domain. Commands are { internal, handler } as the other people commands are. */
export function peopleCondition(domain) {
    const handlers = {
        'people.hit': hitPerson(domain),
        'people.strain': strainPerson(domain),
        'people.heal': healPerson(domain),
        'people.rest': restPerson(domain),
        'people.timeHeal': timePerson(domain),
        'people.unroll': unrollPerson(domain),
    };
    return {
        commands: Object.fromEntries(Object.entries(handlers).map(([name, handler]) => [name, { internal: false, handler }])),
        queries: { 'people.condition': conditionOfNpc(domain) },
    };
}
