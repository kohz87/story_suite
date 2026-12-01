// The reader's condition query for the UI and the narrator (`skills.condition({}) -> view`): the stages, the lead words and the card's tags. The
// caller adds other states and gear words itself. Pure: reads the state only.

import { conditionOf } from './condition-state.js';
import { conditionView } from './condition-view.js';

export const conditionQueries = Object.freeze({
    'skills.condition': state => conditionView(conditionOf(state?.domains?.skills?.condition)),
});
