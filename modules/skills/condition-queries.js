// The reader's condition query for the UI and the narrator (`skills.condition({ other?, gear? }) -> view`): the stages, the lead words and the card's tags. The
// caller adds other states and gear words itself. Pure: reads the state only.

import { conditionOf } from './condition-state.js';
import { conditionView } from './condition-view.js';
import { SKILLS_FEATURE } from './feature.js';

export const conditionQueries = Object.freeze({
    // (null while the Skills switch is off, so nothing leads the Condition line then)
    'skills.condition': Object.assign((state, args) => conditionView(conditionOf(state?.domains?.skills?.condition), { other: args?.other, gear: args?.gear }), { feature: SKILLS_FEATURE }),
});
