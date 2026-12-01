// Who the condition tail names: the people NPC State keeps who are hurt or worn (the dead are left out, at most MAX_PEOPLE), and the reader only
// while the "{{user}}" line is off (with it on, the reader's Condition line there already leads with their wounds and strain). Pure.

import { featureOn } from '../inventory/state.js';
import { conditionOf } from './condition-state.js';
import { conditionTail } from './condition-tail.js';
import { readPersonCondition } from '../people/condition-people.js';

/** The most companions one reply's condition line names. */
const MAX_PEOPLE = 6;

/** The condition line of a tail view ('' when there is nobody to tell of). */
export function peopleConditionLine(view) {
    const people = view?.state?.domains?.people;
    const others = Object.entries(people?.npcs ?? {})
        .filter(([, record]) => record?.lifeState !== 'deceased' && typeof record?.name === 'string')
        .map(([id, record]) => ({ name: record.name, cond: readPersonCondition(people, id) }))
        .filter(({ cond }) => cond.wounds > 0 || cond.strain > 0)
        .slice(0, MAX_PEOPLE);
    const reader = featureOn(view, 'story-block.you') ? [] : [{ name: 'You', cond: conditionOf(view?.state?.domains?.skills?.condition) }];
    return conditionTail([...reader, ...others]);
}
