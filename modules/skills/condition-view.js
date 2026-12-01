// The condition as the UI reads it (the skills.condition query): each track's stage number and word, the lead words of the Condition line, and the
// card's tags. `other` and `gear` are the words the caller has (other states; gear damage). Pure.

import { woundWord } from './condition-wounds.js';
import { strainWord } from './condition-strain.js';
import { leadWords } from './condition-lead.js';
import { conditionTags } from './condition-tags.js';

/** → { wounds: { stage, word }, strain: { stage, word }, lead: [words], tags: [{ kind, text }] }. */
export function conditionView(cond, { other = [], gear = [] } = {}) {
    return {
        wounds: { stage: cond.wounds, word: woundWord(cond.wounds) },
        strain: { stage: cond.strain, word: strainWord(cond.strain) },
        lead: leadWords(cond),
        tags: conditionTags({ wounds: cond.wounds, strain: cond.strain, other, gear }),
    };
}
